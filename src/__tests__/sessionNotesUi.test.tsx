import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, cleanup, within, fireEvent, waitFor } from "@testing-library/react";

const queries = vi.hoisted(() => ({
  getMySessions: vi.fn(),
  getMyPayments: vi.fn(),
  getMyPayoutRows: vi.fn(),
  getExpertById: vi.fn(),
  confirmUpiPaymentReceived: vi.fn(),
  updateSessionStatus: vi.fn(),
}));
const notesApi = vi.hoisted(() => ({
  getSessionNotes: vi.fn(),
  saveSessionBrief: vi.fn(),
  saveSessionFollowup: vi.fn(),
}));
vi.mock("@/lib/data/queries", () => queries);
vi.mock("@/lib/data/sessionNotes", async (orig) => ({ ...(await orig<typeof import("@/lib/data/sessionNotes")>()), ...notesApi }));
vi.mock("@/lib/data/feedback", () => ({ canRate: () => false, getMyFeedback: async () => new Map() }));
vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => <a href={href} {...rest}>{children}</a>,
}));
vi.mock("@/components/dashboard/PaymentModal", () => ({ default: () => null }));

import ClientSessionsPage from "@/app/dashboard/client/sessions/page";
import ExpertSessionsPage from "@/app/dashboard/expert/sessions/page";
import type { Session } from "@/lib/data/types";

const hour = 3600e3;
const session = (over: Partial<Session> & { id: string }): Session => ({
  title: "Quote Check",
  clientId: "c",
  expertId: "e",
  clientName: "Asha Rao",
  expertName: "Shravani Reddy",
  date: "Dec 28, 2026",
  time: "10:00 AM",
  startsAt: new Date(Date.now() + 24 * hour).toISOString(),
  endsAt: new Date(Date.now() + 25 * hour).toISOString(),
  status: "scheduled",
  durationMinutes: 60,
  duration: "60 min",
  amountInr: 2499,
  paymentStatus: "released",
  ...over,
});
const past = { startsAt: new Date(Date.now() - 30 * hour).toISOString(), endsAt: new Date(Date.now() - 29 * hour).toISOString() };

beforeEach(() => {
  Object.values(queries).forEach((f) => f.mockReset());
  Object.values(notesApi).forEach((f) => f.mockReset());
  queries.getMyPayments.mockResolvedValue([]);
  queries.getMyPayoutRows.mockResolvedValue([]);
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const card = async (title: string) => (await screen.findByText(title)).closest("article") as HTMLElement;

describe("Session notes on the Sessions pages", () => {
  it("lets the client write a brief before the call and read the follow-up after", async () => {
    queries.getMySessions.mockResolvedValue([
      session({ id: "up", title: "Kitchen quote" }),
      session({ id: "done", title: "Wardrobe quote", status: "completed", ...past }),
    ]);
    notesApi.getSessionNotes.mockResolvedValue({
      available: true,
      notes: new Map([["done", { sessionId: "done", clientBrief: null, briefUpdatedAt: null, expertFollowup: "1. Ask for the hinge brand", followupUpdatedAt: new Date().toISOString() }]]),
    });
    notesApi.saveSessionBrief.mockResolvedValue(undefined);
    render(<ClientSessionsPage />);

    const up = await card("Kitchen quote");
    fireEvent.click(within(up).getByRole("button", { name: "Write" }));
    fireEvent.change(within(up).getByLabelText("Your brief"), { target: { value: "Check the hardware line" } });
    fireEvent.click(within(up).getByRole("button", { name: "Save" }));
    await waitFor(() => expect(notesApi.saveSessionBrief).toHaveBeenCalledWith("up", "Check the hardware line"));
    expect(await within(up).findByText("Check the hardware line")).toBeTruthy();

    fireEvent.click(screen.getByRole("tab", { name: /All/ }));
    const done = await card("Wardrobe quote");
    expect(within(done).getByText("1. Ask for the hinge brand")).toBeTruthy();
    // The client can't edit the expert's part.
    expect(within(done).queryByRole("button", { name: "Write" })).toBeNull();
  });

  it("asks the expert for a follow-up once the session has started, never before", async () => {
    queries.getMySessions.mockResolvedValue([
      session({ id: "up", title: "Later one" }),
      session({ id: "over", title: "Overdue one", ...past }),
    ]);
    notesApi.getSessionNotes.mockResolvedValue({
      available: true,
      notes: new Map([["up", { sessionId: "up", clientBrief: "The false ceiling rate", briefUpdatedAt: new Date().toISOString(), expertFollowup: null, followupUpdatedAt: null }]]),
    });
    render(<ExpertSessionsPage />);

    const later = await card("Later one");
    expect(within(later).getByText("The false ceiling rate")).toBeTruthy();
    expect(within(later).queryByRole("button", { name: "Write" })).toBeNull();

    fireEvent.click(screen.getByRole("tab", { name: /Past/ }));
    const over = await card("Overdue one");
    expect(within(over).getByText("Mark completed", { selector: "span" })).toBeTruthy();
    expect(within(over).getByRole("button", { name: "Write" })).toBeTruthy();
  });

  it("hides notes entirely on a database without migration 0025", async () => {
    queries.getMySessions.mockResolvedValue([session({ id: "up", title: "Kitchen quote" })]);
    notesApi.getSessionNotes.mockResolvedValue({ available: false, notes: new Map() });
    render(<ClientSessionsPage />);
    await card("Kitchen quote");
    expect(screen.queryByText("Your brief")).toBeNull();
  });
});
