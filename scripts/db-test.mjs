// Runs every migration on an in-process Postgres (PGlite) with Supabase stubs, then
// attacks the RLS/trigger layer as an ordinary signed-in user. Run: npm run test:db
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";

const dir = new URL("../supabase/migrations/", import.meta.url);
const db = new PGlite();

// --- Minimal Supabase environment stubs -----------------------------------
// Supabase sessions run in UTC. Several columns default to timezone('utc', now()),
// which is only the right instant when the session timezone is UTC, so mirror it
// here instead of inheriting the machine's local timezone.
await db.exec(`set timezone to 'UTC'`);
await db.exec(`
  create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
  create schema auth; create schema storage; create schema extensions;
  grant usage on schema public, auth, storage to anon, authenticated, service_role;
  create table auth.users (id uuid primary key default gen_random_uuid(), email text,
    raw_user_meta_data jsonb default '{}', raw_app_meta_data jsonb default '{}');
  create function auth.uid() returns uuid language sql stable as
    $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint);
  create table storage.objects (id uuid default gen_random_uuid(), bucket_id text, name text, owner uuid);
  alter table storage.objects enable row level security;
  create function storage.foldername(name text) returns text[] language sql as
    $$ select string_to_array(name, '/') $$;
  create publication supabase_realtime;
`);

// --- Run every migration in order ------------------------------------------
const files = readdirSync(dir).filter((f) => f.endsWith(".sql")).sort();
for (const f of files) {
  try {
    await db.exec(readFileSync(new URL(f, dir), "utf8"));
    console.log("OK  ", f);
  } catch (e) {
    console.log("FAIL", f, "->", e.message);
    process.exit(1);
  }
}

// --- Security assertions ----------------------------------------------------
let failures = 0;
const as = async (uid, sql, params) => {
  await db.exec(`set role authenticated; select set_config('request.jwt.claim.sub','${uid ?? ""}',false);`);
  try {
    return await db.query(sql, params);
  } finally {
    await db.exec(`reset role; select set_config('request.jwt.claim.sub','',false);`);
  }
};
const expectFail = async (name, uid, sql, params) => {
  try {
    await as(uid, sql, params);
    console.log("VULNERABLE:", name);
    failures++;
  } catch (e) {
    console.log("blocked   :", name, "->", e.message.slice(0, 70));
  }
};
const expectOk = async (name, uid, sql, params) => {
  try {
    const r = await as(uid, sql, params);
    console.log("allowed   :", name);
    return r;
  } catch (e) {
    console.log("UNEXPECTED FAILURE:", name, "->", e.message);
    failures++;
  }
};

const C = "11111111-1111-1111-1111-111111111111";
const C2 = "11111111-1111-1111-1111-222222222222";
const E = "22222222-2222-2222-2222-222222222222";
const A = "33333333-3333-3333-3333-333333333333";

await db.exec(`
  insert into auth.users (id,email) values ('${C}','c@x.com'),('${C2}','c2@x.com'),('${E}','e@x.com'),('${A}','a@x.com');
  update public.profiles set role='expert' where id='${E}';
  update public.profiles set role='admin'  where id='${A}';
  insert into public.expert_profiles (profile_id, professional_title, bio, location, session_rate_inr, status)
    values ('${E}','Architect','bio','Hyd',5000,'approved');
`);

await expectFail("client self-promotes to admin", C, `update public.profiles set role='admin' where id='${C}'`);
await expectFail("client self-promotes to expert", C, `update public.profiles set role='expert' where id='${C}'`);
await expectOk("client renames self", C, `update public.profiles set full_name='Bob' where id='${C}'`);
await expectFail("client reads emails", C, `select email from public.profiles`);
await expectOk("client reads names", C, `select id, full_name, role from public.profiles`);

const future = new Date(Date.now() + 86400e3 * 3).toISOString();
const future2 = new Date(Date.now() + 86400e3 * 3 + 3600e3).toISOString();
const r = await expectOk("client books at spoofed price 1", C,
  `insert into public.sessions (client_id, expert_id, title, starts_at, ends_at, amount_inr, payment_status, status)
   values ('${C}','${E}','Review','${future}','${future2}', 1, 'released', 'completed') returning id, amount_inr, payment_status, status`);
const sid = r?.rows?.[0]?.id;
console.log("   stored:", JSON.stringify(r?.rows?.[0]));
if (r?.rows?.[0]?.amount_inr !== 5000 || r.rows[0].payment_status !== "unpaid" || r.rows[0].status !== "scheduled") {
  console.log("VULNERABLE: booking price/status not forced");
  failures++;
}

await expectFail("client books in the past", C,
  `insert into public.sessions (client_id, expert_id, title, starts_at, ends_at)
   values ('${C}','${E}','x','2020-01-01','2020-01-02')`);
await expectFail("client books with end before start", C,
  `insert into public.sessions (client_id, expert_id, title, starts_at, ends_at)
   values ('${C}','${E}','x', now() + interval '90 days' + interval '1 hour', now() + interval '90 days')`);
await expectFail("expert completes an unpaid session", E, `update public.sessions set status='completed' where id='${sid}'`);
await expectFail("client invents a status", C, `update public.sessions set status='refunded' where id='${sid}'`);
await expectFail("client marks own session paid", C, `update public.sessions set payment_status='escrow_held' where id='${sid}'`);
await expectFail("client lowers price", C, `update public.sessions set amount_inr=1 where id='${sid}'`);
await expectFail("client reassigns expert", C, `update public.sessions set expert_id='${C}' where id='${sid}'`);
await expectFail("client completes session", C, `update public.sessions set status='completed' where id='${sid}'`);
await expectOk("client cancels session", C, `update public.sessions set status='cancelled' where id='${sid}'`);
await expectFail("client re-opens a cancelled session", C, `update public.sessions set status='scheduled' where id='${sid}'`);
await db.exec(`update public.sessions set status='scheduled' where id='${sid}'`);

await expectFail("client inserts payment as paid (razorpay)", C,
  `insert into public.payments (session_id, method, status, amount_inr) values ('${sid}','razorpay','paid',1)`);
await expectFail("client inserts mock payment", C,
  `insert into public.payments (session_id, method, status, amount_inr) values ('${sid}','razorpay_mock','created',1)`);
await expectOk("client records UPI sent (amount spoofed)", C,
  `insert into public.payments (session_id, method, status, amount_inr) values ('${sid}','upi_direct','processing',1)`);
const pay = await db.query(`select amount_inr from public.payments where session_id='${sid}'`);
if (pay.rows[0].amount_inr !== 5000) { console.log("VULNERABLE: payment amount spoofable"); failures++; }
await expectFail("client confirms own UPI payment", C, `update public.payments set status='paid' where session_id='${sid}'`);
const other = await as(C2, `select count(*)::int n from public.payments`);
if (other.rows[0].n !== 0) { console.log("VULNERABLE: stranger sees payments"); failures++; } else console.log("blocked   : stranger sees 0 payments");
await expectOk("expert confirms UPI payment", E, `update public.payments set status='paid' where session_id='${sid}'`);
const s2 = await db.query(`select payment_status from public.sessions where id='${sid}'`);
console.log("   session payment_status after expert confirm:", s2.rows[0].payment_status);
if (s2.rows[0].payment_status !== "released") { console.log("FAIL: status not derived"); failures++; }
await expectFail("client reverts paid payment", C, `update public.payments set status='processing' where session_id='${sid}'`);
await expectOk("expert completes session", E, `update public.sessions set status='completed' where id='${sid}'`);
await expectFail("client re-opens a completed session", C, `update public.sessions set status='scheduled' where id='${sid}'`);
await expectFail("client cancels a completed session", C, `update public.sessions set status='cancelled' where id='${sid}'`);

// service role path (what the Razorpay verify route does)
await db.exec(`
  insert into public.sessions (client_id, expert_id, title, starts_at, ends_at, amount_inr)
    values ('${C}','${E}','Second','${new Date(Date.now()+86400e3*9).toISOString()}','${new Date(Date.now()+86400e3*9+3600e3).toISOString()}',4000);
`);
const s3 = (await db.query(`select id from public.sessions where title='Second'`)).rows[0].id;
await db.exec(`set role service_role`);
await db.exec(`insert into public.payments (session_id, method, status, amount_inr, razorpay_order_id) values ('${s3}','razorpay','created',4000,'order_X')`);
await db.exec(`update public.payments set status='paid', razorpay_payment_id='pay_X' where razorpay_order_id='order_X'`);
await db.exec(`reset role`);
const s4 = await db.query(`select payment_status from public.sessions where id='${s3}'`);
console.log("service-role razorpay paid -> session payment_status:", s4.rows[0].payment_status);
if (s4.rows[0].payment_status !== "escrow_held") { console.log("FAIL: razorpay status"); failures++; }

// --- Admin console: money actions ------------------------------------------
const payS3 = (await db.query(`select id from public.payments where session_id='${s3}'`)).rows[0].id;
await db.exec(`
  insert into public.payment_transfers (payment_id, transfer_type, amount_inr, status) values
    ('${payS3}','booking_release',2400,'pending'),('${payS3}','completion_release',1600,'pending');
`);
const tBooking = (await db.query(`select id from public.payment_transfers where payment_id='${payS3}' and transfer_type='booking_release'`)).rows[0].id;

await expectFail("client marks a payout sent", C, `select public.admin_mark_transfer_paid('${tBooking}', 'x')`);
await expectFail("expert marks their own payout sent", E, `select public.admin_mark_transfer_paid('${tBooking}', 'x')`);
await expectFail("client refunds a session", C, `select public.admin_refund_session('${s3}')`);
await expectFail("expert refunds a session", E, `select public.admin_refund_session('${s3}')`);
// An RLS-blocked UPDATE raises nothing, it just changes zero rows, so check the row itself.
await as(E, `update public.payment_transfers set status='transferred' where id='${tBooking}'`).catch(() => {});
await as(C, `update public.payment_transfers set status='transferred', amount_inr=1 where id='${tBooking}'`).catch(() => {});
const untouched = (await db.query(`select status::text, amount_inr from public.payment_transfers where id='${tBooking}'`)).rows[0];
if (untouched.status !== "pending" || untouched.amount_inr !== 2400) { console.log("VULNERABLE: a participant changed a payout row", JSON.stringify(untouched)); failures++; }
else console.log("blocked   : expert and client cannot edit a payout row (row unchanged)");
const strangerSeesPay = await as(C2, `select count(*)::int n from public.payments`);
if (strangerSeesPay.rows[0].n !== 0) { console.log("VULNERABLE: stranger reads payments"); failures++; } else console.log("blocked   : stranger reads payments");
const adminSeesPay = await as(A, `select count(*)::int n from public.payments`);
if (adminSeesPay.rows[0].n < 2) { console.log("FAIL: admin cannot read all payments"); failures++; } else console.log("allowed   : admin reads all payments (" + adminSeesPay.rows[0].n + ")");

await expectOk("admin marks a payout sent", A, `select public.admin_mark_transfer_paid('${tBooking}', '  UTR-123  ')`);
const tDone = (await db.query(`select status, payout_reference, transferred_at is not null as stamped from public.payment_transfers where id='${tBooking}'`)).rows[0];
if (tDone.status !== "transferred" || tDone.payout_reference !== "UTR-123" || !tDone.stamped) { console.log("FAIL: payout not recorded", JSON.stringify(tDone)); failures++; }
await expectFail("admin marks the same payout sent twice", A, `select public.admin_mark_transfer_paid('${tBooking}', 'again')`);
await expectFail("admin refunds after part was paid out", A, `select public.admin_refund_session('${s3}')`);

// A fresh paid session with nothing paid out yet: the refund must be all-or-nothing.
await db.exec(`
  insert into public.sessions (client_id, expert_id, title, starts_at, ends_at, amount_inr)
    values ('${C}','${E}','Refundable','${new Date(Date.now()+86400e3*12).toISOString()}','${new Date(Date.now()+86400e3*12+3600e3).toISOString()}',3000);
`);
const s5 = (await db.query(`select id from public.sessions where title='Refundable'`)).rows[0].id;
await db.exec(`set role service_role`);
await db.exec(`insert into public.payments (session_id, method, status, amount_inr, razorpay_order_id) values ('${s5}','razorpay','created',3000,'order_R')`);
await db.exec(`update public.payments set status='paid', razorpay_payment_id='pay_R' where razorpay_order_id='order_R'`);
await db.exec(`reset role`);
const payS5 = (await db.query(`select id from public.payments where session_id='${s5}'`)).rows[0].id;
await db.exec(`insert into public.payment_transfers (payment_id, transfer_type, amount_inr, status) values ('${payS5}','booking_release',1800,'pending'),('${payS5}','completion_release',1200,'pending')`);

await db.exec(`
  insert into public.sessions (client_id, expert_id, title, starts_at, ends_at, amount_inr)
    values ('${C}','${E}','Never paid','${new Date(Date.now()+86400e3*15).toISOString()}','${new Date(Date.now()+86400e3*15+3600e3).toISOString()}',3000);
`);
const sUnpaid = (await db.query(`select id from public.sessions where title='Never paid'`)).rows[0].id;
await expectFail("admin refunds an unpaid session", A, `select public.admin_refund_session('${sUnpaid}')`);
await expectFail("admin refunds a session that does not exist", A, `select public.admin_refund_session('00000000-0000-0000-0000-000000000000')`);
await expectOk("admin refunds a paid session", A, `select public.admin_refund_session('${s5}')`);
const refunded = (await db.query(`
  select (select status::text from public.payments where id='${payS5}') pay,
         (select payment_status::text from public.sessions where id='${s5}') sess_pay,
         (select status::text from public.sessions where id='${s5}') sess,
         (select array_agg(status::text) from public.payment_transfers where payment_id='${payS5}') transfers`)).rows[0];
console.log("   after refund:", JSON.stringify(refunded));
if (refunded.pay !== "refunded" || refunded.sess_pay !== "refunded" || refunded.sess !== "cancelled" || !refunded.transfers.every((t) => t === "cancelled")) {
  console.log("FAIL: refund did not update everything"); failures++;
}
await expectFail("admin refunds the same session twice", A, `select public.admin_refund_session('${s5}')`);

// Expert approval stays admin-only.
await db.exec(`
  insert into auth.users (id,email) values ('44444444-4444-4444-4444-444444444444','e2@x.com');
  update public.profiles set role='expert' where id='44444444-4444-4444-4444-444444444444';
  insert into public.expert_profiles (profile_id, professional_title, bio, location, session_rate_inr, status)
    values ('44444444-4444-4444-4444-444444444444','Planner','bio','Pune',4000,'profile_submitted');
`);
await expectFail("expert approves themselves", "44444444-4444-4444-4444-444444444444", `update public.expert_profiles set status='approved' where profile_id='44444444-4444-4444-4444-444444444444'`);
await expectOk("admin approves an expert", A, `update public.expert_profiles set status='approved' where profile_id='44444444-4444-4444-4444-444444444444'`);
await expectOk("admin suspends an expert", A, `update public.expert_profiles set status='suspended' where profile_id='44444444-4444-4444-4444-444444444444'`);
const susp = await as(C, `select count(*)::int n from public.public_experts where id='44444444-4444-4444-4444-444444444444'`);
if (susp.rows[0].n !== 0) { console.log("VULNERABLE: suspended expert still listed"); failures++; } else console.log("blocked   : suspended expert is not listed");

// --- Unread messages ----------------------------------------------------------
const thr = (await db.query(`insert into public.chat_threads (client_id, expert_id) values ('${C}','${E}') returning id`)).rows[0].id;
const unreadOf = async (uid) => (await as(uid, `select thread_id, counterpart_name, unread from public.my_unread_threads()`)).rows;
await db.exec(`
  update public.profiles set full_name='Dr Expert' where id='${E}';
  insert into public.messages (thread_id, sender_id, body, created_at) values
    ('${thr}','${C}','hi', now() - interval '3 minutes'),
    ('${thr}','${C}','are you there', now() - interval '2 minutes'),
    ('${thr}','${E}','yes', now() - interval '1 minute');
`);

let u = await unreadOf(E);
if (u.length !== 1 || u[0].unread !== 2 || u[0].counterpart_name !== "Bob") { console.log("FAIL: expert unread", JSON.stringify(u)); failures++; } else console.log("allowed   : expert sees 2 unread from the client, by name");
u = await unreadOf(C);
if (u.length !== 1 || u[0].unread !== 1 || u[0].counterpart_name !== "Dr Expert") { console.log("FAIL: client unread", JSON.stringify(u)); failures++; } else console.log("allowed   : client sees 1 unread; their own messages do not count");
if ((await unreadOf(C2)).length !== 0) { console.log("VULNERABLE: stranger sees unread for someone else's thread"); failures++; } else console.log("blocked   : stranger sees no unread counts");
if ((await unreadOf(A)).length !== 0) { console.log("FAIL: admin sees other people's unread"); failures++; } else console.log("allowed   : admin is not a participant, so counts only their own (none)");

// A stranger cannot mark someone else's conversation read, or even tell it exists.
await expectOk("stranger marks a thread they are not in as read (silently ignored)", C2, `select public.mark_thread_read('${thr}')`);
await expectOk("marking a thread that does not exist is silently ignored", C2, `select public.mark_thread_read('00000000-0000-0000-0000-000000000000')`);
if ((await unreadOf(E))[0]?.unread !== 2) { console.log("VULNERABLE: a stranger changed the expert's unread"); failures++; } else console.log("blocked   : stranger could not change the expert's unread count");
const strangerRows = (await db.query(`select count(*)::int n from public.thread_reads where user_id='${C2}'`)).rows[0].n;
if (strangerRows !== 0) { console.log("VULNERABLE: stranger got a read marker on a thread they are not in"); failures++; }

// Read markers are private: no read receipts.
await expectFail("client writes a read marker directly", C, `insert into public.thread_reads (thread_id, user_id, last_read_at) values ('${thr}','${C}', now())`);
await expectFail("client edits the expert's read marker", C, `update public.thread_reads set last_read_at = now() where user_id='${E}'`);
const seen = await as(C, `select count(*)::int n from public.thread_reads where user_id <> '${C}'`);
if (seen.rows[0].n !== 0) { console.log("VULNERABLE: client can see the expert's read markers (read receipts)"); failures++; } else console.log("blocked   : client cannot see the expert's read markers");

await expectOk("expert marks the conversation read", E, `select public.mark_thread_read('${thr}')`);
if ((await unreadOf(E)).length !== 0) { console.log("FAIL: still unread after marking read"); failures++; } else console.log("allowed   : expert's unread drops to zero after reading");
if ((await unreadOf(C)).length !== 1) { console.log("FAIL: the expert reading changed the client's unread"); failures++; } else console.log("allowed   : the client's unread is unaffected by the expert reading");

// Reading up to a specific message leaves later ones unread (no lost microseconds).
const msgs = (await db.query(`select id, body from public.messages where thread_id='${thr}' and sender_id='${C}' order by created_at`)).rows;
await db.exec(`delete from public.thread_reads where thread_id='${thr}' and user_id='${E}'`);
await expectOk("expert reads up to the first message only", E, `select public.mark_thread_read('${thr}', '${msgs[0].id}')`);
u = await unreadOf(E);
if (u.length !== 1 || u[0].unread !== 1) { console.log("FAIL: reading up to a message should leave the later one unread", JSON.stringify(u)); failures++; } else console.log("allowed   : reading up to one message leaves the later one unread");
await expectOk("naming a message from another conversation is ignored", E, `select public.mark_thread_read('${thr}', '${(await db.query(`select id from public.messages where thread_id <> '${thr}' limit 1`)).rows[0]?.id ?? "00000000-0000-0000-0000-000000000000"}')`);
await expectOk("expert then reads everything", E, `select public.mark_thread_read('${thr}')`);
if ((await unreadOf(E)).length !== 0) { console.log("FAIL: not zero after reading everything"); failures++; }

// A new message after reading is unread again; the marker never moves backwards.
await db.exec(`insert into public.messages (thread_id, sender_id, body) values ('${thr}','${C}','one more')`);
u = await unreadOf(E);
if (u.length !== 1 || u[0].unread !== 1) { console.log("FAIL: new message not counted", JSON.stringify(u)); failures++; } else console.log("allowed   : a message after reading counts as unread");
const before = (await db.query(`select last_read_at from public.thread_reads where thread_id='${thr}' and user_id='${E}'`)).rows[0].last_read_at;
await db.exec(`update public.thread_reads set last_read_at = now() + interval '1 hour' where thread_id='${thr}' and user_id='${E}'`);
await expectOk("marking read again never moves the marker backwards", E, `select public.mark_thread_read('${thr}')`);
const after = (await db.query(`select last_read_at from public.thread_reads where thread_id='${thr}' and user_id='${E}'`)).rows[0].last_read_at;
if (new Date(after) < new Date(before)) { console.log("FAIL: marker moved backwards"); failures++; }

// --- Expert invitations ---------------------------------------------------------
const INV = "55555555-5555-5555-5555-555555555555";
const INV2 = "66666666-6666-6666-6666-666666666666";
await db.exec(`
  insert into auth.users (id,email) values ('${INV}','invited@x.com'),('${INV2}','invited2@x.com');
  update public.profiles set role='expert' where id in ('${INV}','${INV2}');
  insert into public.expert_profiles (profile_id, professional_title, session_rate_inr, status, invited_by)
    values ('${INV}','',1,'invited','${A}'),('${INV2}','',1,'invited','${A}');
`);
const statusOf = async (id) => (await db.query(`select status::text s from public.expert_profiles where profile_id='${id}'`)).rows[0].s;

await expectFail("invited expert approves themselves", INV, `update public.expert_profiles set status='approved' where profile_id='${INV}'`);
await expectOk("invited expert submits their profile", INV, `update public.expert_profiles set professional_title='Landscape Architect', bio='A long enough bio for review.', location='Goa', session_rate_inr=3500, status='profile_submitted' where profile_id='${INV}'`);
if ((await statusOf(INV)) !== "profile_submitted") { console.log("FAIL: submission did not take"); failures++; }

// An RLS-blocked UPDATE changes zero rows instead of raising, so check the row.
await as(INV, `update public.expert_profiles set status='profile_submitted', professional_title='Hijack' where profile_id='${INV2}'`).catch(() => {});
const theirs = (await db.query(`select status::text s, professional_title t from public.expert_profiles where profile_id='${INV2}'`)).rows[0];
if (theirs.s !== "invited" || theirs.t !== "") { console.log("VULNERABLE: an expert changed someone else's invitation", JSON.stringify(theirs)); failures++; } else console.log("blocked   : an expert cannot submit or edit someone else's invitation (row unchanged)");

await expectFail("submitted expert approves themselves", INV, `update public.expert_profiles set status='approved' where profile_id='${INV}'`);
await db.exec(`update public.expert_profiles set status='rejected' where profile_id='${INV}'`);
await expectFail("rejected expert resubmits themselves", INV, `update public.expert_profiles set status='profile_submitted' where profile_id='${INV}'`);

await expectFail("admin approves an invitation that has no profile yet", A, `update public.expert_profiles set status='approved' where profile_id='${INV2}'`);
if ((await statusOf(INV2)) !== "invited") { console.log("VULNERABLE: an empty invitation was approved"); failures++; }
await expectOk("admin approves once a profile was submitted", A, `update public.expert_profiles set status='approved' where profile_id='${INV}'`);
const listed = (await as(C, `select count(*)::int n from public.public_experts where id='${INV2}'`)).rows[0].n;
if (listed !== 0) { console.log("VULNERABLE: an invited placeholder is listed publicly"); failures++; } else console.log("blocked   : an invited placeholder is not listed publicly");

const anon = await db.query(`select count(*)::int n from public.public_experts`);
console.log("public_experts rows:", anon.rows[0].n);

// --- Saved floorplans: only the owner sees or changes them -------------------
const plan = await expectOk("client saves a plan", C,
  `insert into public.plans (name, kind, data) values ('Flat','interior','{"version":1}') returning id, owner_id`);
const planId = plan?.rows?.[0]?.id;
if (plan?.rows?.[0]?.owner_id !== C) { console.log("FAIL: plan owner not set from sign-in"); failures++; }
await expectFail("client saves a plan as someone else", C,
  `insert into public.plans (owner_id, name, kind, data) values ('${C2}','x','plot','{}')`);
const strangerPlans = (await as(C2, `select count(*)::int n from public.plans`)).rows[0].n;
if (strangerPlans !== 0) { console.log("VULNERABLE: stranger reads plans"); failures++; } else console.log("blocked   : stranger reads plans");
await as(C2, `update public.plans set name='hacked' where id='${planId}'`).catch(() => {});
await as(C2, `delete from public.plans where id='${planId}'`).catch(() => {});
const kept = (await db.query(`select name from public.plans where id='${planId}'`)).rows[0];
if (kept?.name !== "Flat") { console.log("VULNERABLE: stranger changed or deleted a plan"); failures++; } else console.log("blocked   : stranger changes or deletes a plan");
await as(C, `update public.plans set owner_id='${C2}' where id='${planId}'`).catch(() => {});
const owner = (await db.query(`select owner_id from public.plans where id='${planId}'`)).rows[0].owner_id;
if (owner !== C) { console.log("VULNERABLE: plan handed to another account"); failures++; } else console.log("blocked   : owner hands a plan to another account");
try {
  await db.exec(`set role anon`);
  await db.query(`select * from public.plans`);
  console.log("VULNERABLE: signed-out visitor reads plans"); failures++;
} catch (e) {
  console.log("blocked   : signed-out visitor reads plans ->", e.message.slice(0, 50));
} finally {
  await db.exec(`reset role`);
}

// --- Email log: only the server reads or writes it ----------------------------
await expectFail("client reads the email log", C, `select * from public.email_log`);
await expectFail("client marks an email as sent", C, `insert into public.email_log (session_id, kind) values ('${s3}','session_reminder')`);
await db.exec(`set role service_role`);
const claim1 = await db.query(`insert into public.email_log (session_id, kind) values ('${s3}','booking_paid') on conflict do nothing returning session_id`);
const claim2 = await db.query(`insert into public.email_log (session_id, kind) values ('${s3}','booking_paid') on conflict do nothing returning session_id`);
await db.exec(`reset role`);
if (claim1.rows.length !== 1 || claim2.rows.length !== 0) { console.log("FAIL: an email could be claimed twice"); failures++; } else console.log("allowed   : server claims an email once; a second claim finds it taken");


// --- Leads: anyone submits, nobody but admins reads or works them ---------------
await expectOk("visitor submits a quote-check lead", C2,
  `insert into public.inquiries (full_name, email, message, source, phone, city, utm_source) values ('Lead','l@x.com','Check my quote','quote_check','+91 90000 00000','Pune','instagram')`);
await expectFail("visitor pre-marks a lead as booked", C2,
  `insert into public.inquiries (full_name, email, message, source, status) values ('Lead','l@x.com','x','quote_check','booked')`);
await expectFail("visitor files a lead under an unknown source", C2,
  `insert into public.inquiries (full_name, email, message, source) values ('Lead','l@x.com','x','spam')`);
const leadsSeen = (await as(C2, `select count(*)::int n from public.inquiries`)).rows[0].n;
if (leadsSeen !== 0) { console.log("VULNERABLE: a non-admin reads leads"); failures++; } else console.log("blocked   : a non-admin reads leads");
await as(C2, `update public.inquiries set status='closed'`).catch(() => {});
const stillNew = (await db.query(`select count(*)::int n from public.inquiries where status='new'`)).rows[0].n;
if (stillNew < 1) { console.log("VULNERABLE: a non-admin changed a lead"); failures++; } else console.log("blocked   : a non-admin changes a lead (rows unchanged)");
await expectOk("admin marks a lead contacted", A, `update public.inquiries set status='contacted', admin_note='Called' where source='quote_check'`);
await expectFail("admin sets an unknown lead status", A, `update public.inquiries set status='maybe' where source='quote_check'`);

// --- Session feedback: the client, once, after the session -----------------------
await expectFail("stranger leaves feedback on someone else's session", C2,
  `insert into public.session_feedback (session_id, client_id, rating) values ('${sid}','${C2}',1)`);
await expectFail("client leaves feedback in someone else's name", C,
  `insert into public.session_feedback (session_id, client_id, rating) values ('${sid}','${C2}',5)`);
await expectFail("client rates 9 out of 5", C,
  `insert into public.session_feedback (session_id, client_id, rating) values ('${sid}','${C}',9)`);
await expectOk("client rates a completed session", C,
  `insert into public.session_feedback (session_id, client_id, rating, comment, may_quote) values ('${sid}','${C}',5,'Saved us lakhs',true)`);
await expectFail("client rates the same session twice", C,
  `insert into public.session_feedback (session_id, client_id, rating) values ('${sid}','${C}',1)`);
await as(C, `update public.session_feedback set rating=1 where session_id='${sid}'`).catch(() => {});
if ((await db.query(`select rating from public.session_feedback where session_id='${sid}'`)).rows[0].rating !== 5) { console.log("VULNERABLE: feedback edited after the fact"); failures++; } else console.log("blocked   : client edits feedback after sending it");
const fbExpert = (await as(E, `select count(*)::int n from public.session_feedback`)).rows[0].n;
const fbStranger = (await as(C2, `select count(*)::int n from public.session_feedback`)).rows[0].n;
if (fbExpert !== 1 || fbStranger !== 0) { console.log("FAIL: feedback visibility wrong", fbExpert, fbStranger); failures++; } else console.log("allowed   : the expert reads feedback on their session; a stranger sees none");
const fut3 = new Date(Date.now() + 86400e3 * 47 + 7 * 3600e3).toISOString();
const fut4 = new Date(Date.now() + 86400e3 * 47 + 8 * 3600e3).toISOString();
const upcoming = await db.query(`insert into public.sessions (client_id, expert_id, title, starts_at, ends_at) values ('${C}','${E}','Later','${fut3}','${fut4}') returning id`);
await expectFail("client rates a session that hasn't happened", C,
  `insert into public.session_feedback (session_id, client_id, rating) values ('${upcoming.rows[0].id}','${C}',5)`);

// --- Session notes: the client's brief before, the expert's follow-up after ------
const later = upcoming.rows[0].id;
await expectOk("client writes a brief for an upcoming session", C, `select public.set_session_brief('${later}', '  Check the kitchen quote  ')`);
await expectFail("stranger writes a brief on someone else's session", C2, `select public.set_session_brief('${later}', 'spam')`);
await expectFail("expert writes the client's brief", E, `select public.set_session_brief('${later}', 'x')`);
await expectFail("client writes a brief after the session is over", C, `select public.set_session_brief('${sid}', 'too late')`);
await expectFail("expert writes a follow-up before the session starts", E, `select public.set_session_followup('${later}', 'early')`);
await expectFail("client writes the expert's follow-up", C, `select public.set_session_followup('${sid}', 'fake')`);
await expectOk("expert writes the follow-up for a completed session", E, `select public.set_session_followup('${sid}', '1. Ask for the brand of the hinges')`);
await expectFail("client writes session notes directly", C, `insert into public.session_notes (session_id, client_brief) values ('${sid}', 'x')`);
await as(C, `update public.session_notes set expert_followup='edited' where session_id='${sid}'`).catch(() => {});
const fu = (await db.query(`select expert_followup from public.session_notes where session_id='${sid}'`)).rows[0]?.expert_followup;
if (fu !== '1. Ask for the brand of the hinges') { console.log("VULNERABLE: client edited the follow-up", fu); failures++; } else console.log("blocked   : client edits the expert's follow-up directly");
const brief = (await db.query(`select client_brief from public.session_notes where session_id='${later}'`)).rows[0]?.client_brief;
if (brief !== 'Check the kitchen quote') { console.log("FAIL: brief not trimmed/stored", brief); failures++; } else console.log("allowed   : brief stored, trimmed");
const notesC = (await as(C, `select count(*)::int n from public.session_notes`)).rows[0].n;
const notesE = (await as(E, `select count(*)::int n from public.session_notes`)).rows[0].n;
const notesC2 = (await as(C2, `select count(*)::int n from public.session_notes`)).rows[0].n;
if (notesC !== 2 || notesE !== 2 || notesC2 !== 0) { console.log("FAIL: notes visibility wrong", notesC, notesE, notesC2); failures++; } else console.log("allowed   : both participants read the notes; a stranger sees none");

// --- Setup files the owner pastes into a new project (no default table access here, like new Supabase projects) ---
const vault = (await db.query(`select public, file_size_limit from storage.buckets where id='vault'`)).rows[0];
if (!vault || vault.public !== false) { console.log("FAIL: vault bucket missing or public", vault); failures++; } else console.log("allowed   : private vault bucket exists");
try {
  await db.exec(`set role service_role; select count(*) from public.payments; select count(*) from public.email_log; reset role;`);
  console.log("allowed   : server code reads its tables");
} catch (e) { await db.exec("reset role"); console.log("UNEXPECTED FAILURE: server code reads its tables ->", e.message); failures++; }
await db.exec(`insert into auth.users (email) values ('boss@x.com'), ('pro@x.com')`);
const logins = readFileSync(new URL("../supabase/deploy/draft_logins.sql", import.meta.url), "utf8")
  .replace("ADMIN_EMAIL_HERE", "Boss@x.com").replace("EXPERT_EMAIL_HERE", "pro@x.com");
await db.exec(logins);
await db.exec(logins); // safe to run twice
const made = (await db.query(`select p.role::text, e.status::text from public.profiles p left join public.expert_profiles e on e.profile_id = p.id
  where p.id in (select id from auth.users where email in ('boss@x.com','pro@x.com')) order by p.role::text`)).rows;
if (JSON.stringify(made) !== JSON.stringify([{ role: "admin", status: null }, { role: "expert", status: "invited" }])) { console.log("FAIL: draft logins", made); failures++; } else console.log("allowed   : draft_logins.sql makes one admin and one invited expert");

console.log(failures ? `\n${failures} PROBLEM(S)` : "\nALL CHECKS PASSED");
process.exit(failures ? 1 : 0);
