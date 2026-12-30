"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/utils/supabase/client";
import { motion } from "framer-motion";
import { ArrowLeft, Loader2 } from "lucide-react";

/** Turns raw auth/network errors into something a person can act on. */
function friendlyAuthError(err: unknown, fallback: string): string {
  const msg = err instanceof Error ? err.message : "";
  if (/failed to fetch|networkerror|load failed|network request failed/i.test(msg))
    return "We can't reach the server. Check your connection and try again.";
  if (/rate limit|too many|for security purposes/i.test(msg))
    return "Too many attempts. Please wait a minute and try again.";
  // Supabase's built-in email only reaches the project's own team until custom SMTP is on (docs/LAUNCH-SETUP.md).
  if (/not authorized|error sending/i.test(msg))
    return "We couldn't send your sign-in email just now. Please try again later.";
  if (/invalid login credentials/i.test(msg)) return "That email and password don't match.";
  if (/expired|otp.*invalid|invalid.*otp|token.*invalid/i.test(msg))
    return "That code is wrong or has expired. Request a new one.";
  return msg || fallback;
}

/** Where to go after signing in: the page the route guard bounced them from, if it belongs to their dashboard. */
function postLoginPath(role: "client" | "expert" | "admin"): string {
  const base = `/dashboard/${role}`;
  try {
    const from = new URLSearchParams(window.location.search).get("redirectedFrom");
    if (from && (from === base || from.startsWith(base + "/"))) return from;
  } catch {
    /* ignore */
  }
  return base;
}

export default function LoginPage() {
  const router = useRouter();
  const [role, setRole] = useState<"client" | "expert">("client");
  
  // Unified Client Input (Email or Mobile)
  const [clientInput, setClientInput] = useState("");
  
  // Derive input type directly during render
  const trimmedInput = clientInput.trim();
  const cleanDigits = trimmedInput.replace(/[\s-()]/g, "");
  const startsWithNumbers = /^\d{6,}/.test(cleanDigits);
  const hasAtSign = trimmedInput.includes("@");

  // Text-message codes need an SMS provider, so phone sign-in stays off until one is set up.
  const phoneSignIn = process.env.NODE_ENV === "development" || process.env.NEXT_PUBLIC_PHONE_SIGNIN === "true";
  const inputType = (phoneSignIn && startsWithNumbers && !hasAtSign) ? "phone" : "email";
  
  // Verification States
  const [otp, setOtp] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [magicLinkSent, setMagicLinkSent] = useState(false);
  
  // Expert Login States
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  
  // Status States
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  /**
   * Dev-only login shortcuts. Every bypass below is gated on this — without it
   * the fixed test credentials work in production and hand out expert sessions.
   *
   * The shortcuts sign in for real, as the seeded accounts from
   * scripts/seed-dev-users.mjs (client@sos.com / expert@sos.com, password
   * "password") — not a fake cookie. proxy.ts checks Postgres via the real
   * Supabase session, so a fake cookie never actually got past it; this was a
   * dead bypass that appeared to work (redirected) but always bounced back to
   * /login. If Supabase isn't configured at all, there's nothing to sign into,
   * so that one case still falls back to the fake cookie for local UI-only
   * testing.
   */
  const isDev = process.env.NODE_ENV === "development";
  const DEV_EMAIL = { client: "client@sos.com", expert: "expert@sos.com" };
  const DEV_PASSWORD = "password";


  const handlePhoneChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    let val = e.target.value;
    if (!phoneSignIn) {
      setClientInput(val);
      if (error) setError("");
      return;
    }
    const cleanedVal = val.trim();
    
    // Automatically strip leading +91 or 91 if it starts with it, so it aligns with the visual +91 prefix!
    if (cleanedVal.startsWith("+91")) {
      val = cleanedVal.substring(3).trim();
    } else if (cleanedVal.startsWith("91") && cleanedVal.replace(/\D/g, "").length === 12) {
      val = cleanedVal.substring(2).trim();
    }

    // If it's a phone number sequence (and doesn't contain an @), keep only digits and cap at 10
    const testDigits = val.replace(/[\s-()]/g, "");
    if (/^\d{6,}/.test(testDigits) && !val.includes("@")) {
      val = val.replace(/\D/g, "").slice(0, 10);
    }
    
    setClientInput(val);
    if (error) setError("");
  };

  const handleClientSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    const cleanedInput = clientInput.trim();
    
    if (inputType === "email") {
      // Magic Link Flow
      try {
        if (isDev && (cleanedInput.toLowerCase() === "test@sos.com" || !supabase)) {
          // Dev bypass
          setTimeout(() => {
            setMagicLinkSent(true);
            setLoading(false);
          }, 1200);
          return;
        }
        if (!supabase) throw new Error("Auth is not configured.");

        const { error } = await supabase.auth.signInWithOtp({
          email: cleanedInput,
          options: {
            // /auth/accept turns the link into a session first; the dashboard's route guard would bounce it.
            emailRedirectTo: `${window.location.origin}/auth/accept`,
          }
        });
        if (error) throw error;
        setMagicLinkSent(true);
      } catch (err) {
        setError(friendlyAuthError(err, "Failed to send magic link"));
      } finally {
        setLoading(false);
      }
    } else if (inputType === "phone") {
      // Phone OTP Flow
      let phoneNum = cleanedInput.replace(/\D/g, "");
      if (phoneNum.length === 12 && phoneNum.startsWith("91")) {
        phoneNum = phoneNum.slice(2);
      }

      if (phoneNum.length < 10) {
        setError("Please enter a valid 10-digit mobile number.");
        setLoading(false);
        return;
      }

      try {
        if (isDev && (phoneNum === "0000000000" || !supabase)) {
          // Dev bypass
          setTimeout(() => {
            setOtpSent(true);
            setLoading(false);
          }, 1200);
          return;
        }
        if (!supabase) throw new Error("Auth is not configured.");

        const { error } = await supabase.auth.signInWithOtp({
          phone: `+91${phoneNum}`,
        });
        if (error) throw error;
        setOtpSent(true);
      } catch (err) {
        setError(friendlyAuthError(err, "Failed to send OTP"));
      } finally {
        setLoading(false);
      }
    } else {
      setError("Please enter a valid email address or 10-digit mobile number.");
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (otp.length !== 6) {
      setError("OTP must be exactly 6 digits.");
      return;
    }
    setLoading(true);

    let phoneNum = clientInput.replace(/\D/g, "");
    if (phoneNum.length === 12 && phoneNum.startsWith("91")) {
      phoneNum = phoneNum.slice(2);
    }

    const isDevShortcut = isDev && phoneNum === "0000000000" && otp === "123456";

    try {
      if (isDevShortcut && !supabase) {
        // Nothing to sign into — fall back to the fake cookie so the UI is
        // still walkable when Supabase env vars are absent entirely.
        setTimeout(() => {
          document.cookie = `trusted_device_token=dev-token-client; max-age=${30 * 24 * 60 * 60}; path=/; SameSite=Lax; Secure`;
          router.push(postLoginPath("client"));
        }, 1000);
        return;
      }
      if (!supabase) throw new Error("Auth is not configured.");

      if (isDevShortcut) {
        const { error } = await supabase.auth.signInWithPassword({
          email: DEV_EMAIL.client,
          password: DEV_PASSWORD,
        });
        if (error) throw new Error(`${error.message} — run scripts/seed-dev-users.mjs`);
        router.push(postLoginPath("client"));
        return;
      }

      const { data, error } = await supabase.auth.verifyOtp({
        phone: `+91${phoneNum}`,
        token: otp,
        type: 'sms'
      });
      if (error) throw error;
      
      // Profile creation for clients only (upon successful OTP verification)
      if (data?.user) {
        const { data: profile } = await supabase
          .from("profiles")
          .select("id")
          .eq("id", data.user.id)
          .single();
        
        if (!profile) {
          await supabase.from("profiles").insert({
            id: data.user.id,
            phone: data.user.phone || `+91${phoneNum}`,
            email: data.user.email || null,
            full_name: data.user.user_metadata?.full_name || 'Client User',
            role: 'client'
          });
        }
      }
      
      router.push(postLoginPath("client"));
    } catch (err) {
      setError(friendlyAuthError(err, "Invalid OTP"));
    } finally {
      setLoading(false);
    }
  };

  // Dev-only: simulates clicking the magic link, by actually signing in as
  // the seeded dev client. Gated on isDev at both the handler and the button
  // that calls it — this must never be reachable in production, since it
  // would let any visitor sign in as the seeded test account for real.
  const handleSimulatedMagicLinkVerify = async () => {
    if (!isDev) return;
    if (!supabase) {
      document.cookie = `trusted_device_token=dev-token-client; max-age=${30 * 24 * 60 * 60}; path=/; SameSite=Lax; Secure`;
      router.push(postLoginPath("client"));
      return;
    }
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: DEV_EMAIL.client,
        password: DEV_PASSWORD,
      });
      if (error) throw new Error(`${error.message} — run scripts/seed-dev-users.mjs`);
      router.push(postLoginPath("client"));
    } catch (err) {
      setError(friendlyAuthError(err, "Dev sign-in failed"));
    }
  };

  const handleExpertLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!email || !email.includes("@")) {
      setError("Please enter a valid email address.");
      return;
    }
    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }
    setLoading(true);

    const isDevShortcut = isDev && email === "test@sos.com" && password === "password";

    try {
      if (isDevShortcut && !supabase) {
        // Nothing to sign into — fall back to the fake cookie so the UI is
        // still walkable when Supabase env vars are absent entirely.
        setTimeout(() => {
          document.cookie = `trusted_device_token=dev-token-expert; max-age=${30 * 24 * 60 * 60}; path=/; SameSite=Lax; Secure`;
          router.push(postLoginPath("expert"));
        }, 1000);
        return;
      }
      if (!supabase) throw new Error("Auth is not configured.");

      const signInEmail = isDevShortcut ? DEV_EMAIL.expert : email;
      const signInPassword = isDevShortcut ? DEV_PASSWORD : password;

      const { data, error } = await supabase.auth.signInWithPassword({
        email: signInEmail,
        password: signInPassword,
      });
      if (error) throw new Error(isDevShortcut ? `${error.message} — run scripts/seed-dev-users.mjs` : error.message);
      
      if (data?.user) {
        const { data: profile, error: profileErr } = await supabase
          .from("profiles")
          .select("role")
          .eq("id", data.user.id)
          .single();
        
        if (profileErr || !profile || (profile.role !== 'expert' && profile.role !== 'admin')) {
          // Reject anyone who is neither an invited expert nor an admin
          await supabase.auth.signOut();
          throw new Error("Access denied: only pre-registered experts and admins can log in here.");
        }
        router.push(postLoginPath(profile.role === 'admin' ? "admin" : "expert"));
        return;
      }
      
      router.push(postLoginPath("expert"));
    } catch (err) {
      setError(friendlyAuthError(err, "Invalid credentials"));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-4 relative bg-[var(--bg-base)] overflow-hidden">
      {/* Background Cinematic Lighting */}
      <div className="absolute top-1/3 left-1/2 -translate-x-1/2 w-[1000px] h-[1000px] bg-[#5F4B8B]/10 rounded-full blur-[200px] pointer-events-none z-0"></div>

      <div className="w-full max-w-[500px] relative z-10 my-24 md:my-32">
        
        {/* Minimal Header */}
        <div className="text-center mb-20">
          <h1 className="font-inter text-4xl md:text-5xl font-light tracking-[0.15em] text-[var(--text-primary)] uppercase">
            Sign In
          </h1>
        </div>

        {/* Minimal Role Switcher */}
        <div className="flex justify-center gap-20 mb-16 border-b border-[var(--border)]">
          <button 
            className={`pb-5 text-[12px] font-mono-sos font-bold tracking-[0.3em] uppercase transition-colors relative ${
              role === "client" ? "text-[var(--text-primary)]" : "text-[var(--text-faint)] hover:text-[var(--text-muted)]"
            }`}
            type="button"
            onClick={() => { 
              setRole("client"); 
              setError(""); 
              setOtpSent(false); 
              setMagicLinkSent(false); 
            }}
          >
            Client
            {role === "client" && (
              <motion.span 
                layoutId="login-role-indicator"
                className="absolute bottom-0 left-0 w-full h-[1.5px] bg-[var(--text-primary)] shadow-[0_0_8px_rgba(255,255,255,0.4)]"
              />
            )}
          </button>
          <button 
            className={`pb-5 text-[12px] font-mono-sos font-bold tracking-[0.3em] uppercase transition-colors relative ${
              role === "expert" ? "text-[var(--text-primary)]" : "text-[var(--text-faint)] hover:text-[var(--text-muted)]"
            }`}
            type="button"
            onClick={() => { 
              setRole("expert"); 
              setError(""); 
            }}
          >
            Expert
            {role === "expert" && (
              <motion.span 
                layoutId="login-role-indicator"
                className="absolute bottom-0 left-0 w-full h-[1.5px] bg-[var(--text-primary)] shadow-[0_0_8px_rgba(255,255,255,0.4)]"
              />
            )}
          </button>
        </div>

        {/* Form Container (Extremely Minimalistic & Borderless) */}
        <div className="p-0 border-none bg-transparent shadow-none">
          {error && (
            <div className="mb-12 text-[11px] text-red-400 font-mono-sos text-center bg-red-500/10 py-5 px-6 border border-red-500/25 rounded-none">
              {error}
            </div>
          )}

          {role === "client" ? (
            // CLIENT PASSWORDSLESS LOGIN
            !otpSent && !magicLinkSent ? (
              <form onSubmit={handleClientSubmit} className="space-y-14">
                <div className="relative group">
                  <label className="block text-[10px] font-mono-sos font-bold tracking-[0.3em] uppercase mb-6 text-[var(--text-muted)] group-focus-within:text-[var(--text-primary)] transition-colors">
                    {phoneSignIn ? "Email or Mobile Number" : "Email"}
                  </label>
                  <div className="flex items-center border-b border-[var(--border)] group-focus-within:border-[var(--text-primary)] transition-colors pb-6">
                    {inputType === "phone" && (
                      <span className="font-inter text-lg font-light text-[var(--text-primary)] mr-2 tracking-wide select-none animate-in fade-in slide-in-from-left-2 duration-300">
                        +91
                      </span>
                    )}
                    <input 
                      type={phoneSignIn ? "text" : "email"}
                      autoComplete="email"
                      required
                      value={clientInput}
                      onChange={handlePhoneChange}
                      maxLength={inputType === "phone" ? 10 : undefined}
                      className="flex-1 bg-transparent outline-none font-inter text-lg font-light tracking-wide text-[var(--text-primary)] placeholder-[var(--text-faint)]"
                      aria-label={phoneSignIn ? "Phone number or email" : "Email"}
                      placeholder={phoneSignIn ? "phone number or email" : "you@example.com"}
                    />
                  </div>
                </div>

                {inputType === "phone" && (
                  <p className="text-[10px] text-[var(--text-muted)] text-center font-mono-sos tracking-wide leading-relaxed animate-in fade-in duration-300">
                    Verification code will be sent via SMS/WhatsApp
                  </p>
                )}

                <div className="pt-6">
                  <button 
                    type="submit" 
                    disabled={loading || !clientInput.trim()}
                    className="w-full bg-[var(--text-primary)] text-[var(--bg-base)] font-mono-sos font-bold tracking-[0.3em] uppercase text-[12px] py-6 rounded-none transition-all hover:opacity-90 disabled:opacity-30 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                  >
                    {loading ? (
                      <>
                        <Loader2 size={14} className="animate-spin" />
                        Sending...
                      </>
                    ) : inputType === "email" ? (
                      "Send Magic Link"
                    ) : inputType === "phone" ? (
                      "Send OTP Code"
                    ) : (
                      "Continue"
                    )}
                  </button>
                </div>
              </form>
            ) : otpSent ? (
              // OTP VERIFICATION STATE
              <form onSubmit={handleVerifyOtp} className="space-y-14 animate-in fade-in duration-300">
                <div className="relative group text-center">
                  <label className="block text-[10px] font-mono-sos font-bold tracking-[0.3em] uppercase mb-6 text-[var(--text-muted)] text-center">
                    Enter Verification Code
                  </label>
                  <p className="text-[11px] text-[var(--text-muted)] mb-10 font-mono-sos">
                    Sent to <strong className="text-[var(--text-primary)]">{clientInput}</strong>
                  </p>
                  <input 
                    type="text"
                    required
                    maxLength={6}
                    value={otp}
                    onChange={(e) => { setOtp(e.target.value.replace(/\D/g, '')); setError(""); }}
                    className="w-full bg-transparent border-b border-[var(--border)] group-focus-within:border-[var(--text-primary)] transition-colors pb-6 outline-none font-inter text-4xl font-light tracking-[0.8em] text-center text-[var(--text-primary)] placeholder-[var(--text-faint)]"
                    placeholder="------"
                  />
                </div>
                
                <div className="pt-6">
                  <button 
                    type="submit" 
                    disabled={loading || otp.length !== 6}
                    className="w-full bg-[var(--text-primary)] text-[var(--bg-base)] font-mono-sos font-bold tracking-[0.3em] uppercase text-[12px] py-6 rounded-none transition-all hover:opacity-90 disabled:opacity-30 disabled:cursor-not-allowed"
                  >
                    {loading ? "Verifying..." : "Verify & Sign In"}
                  </button>
                </div>

                <button 
                  type="button" 
                  onClick={() => { setOtpSent(false); setOtp(""); setError(""); }}
                  className="w-full text-center text-[10px] uppercase tracking-[0.25em] font-mono-sos font-bold text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors mt-8 block"
                >
                  <ArrowLeft size={12} className="inline mr-1.5 -mt-0.5" /> Back to input
                </button>
              </form>
            ) : (
              // MAGIC LINK CONFIRMATION STATE
              <div className="space-y-10 text-center py-6 animate-in fade-in duration-300">
                <h3 className="text-base font-mono-sos tracking-[0.2em] text-[var(--text-primary)] uppercase">Check Your Inbox</h3>
                <p className="text-sm text-[var(--text-muted)] leading-relaxed font-inter font-light">
                  We sent a secure magic link to <strong className="text-[var(--text-primary)]">{clientInput}</strong>. Open it on this device or your PC to enter the dashboard.
                </p>

                {/* Dev-only shortcut — never rendered in production */}
                {isDev && (
                  <div className="pt-4">
                    <button
                      type="button"
                      onClick={handleSimulatedMagicLinkVerify}
                      className="w-full bg-white/[0.04] hover:bg-white/[0.08] border border-[var(--border-strong)] text-[var(--text-primary)] font-mono-sos font-bold tracking-[0.25em] uppercase text-[10px] py-5 rounded-none transition-all"
                    >
                      💡 Verify Simulated Link (dev)
                    </button>
                  </div>
                )}

                <button 
                  type="button" 
                  onClick={() => { setMagicLinkSent(false); setError(""); }}
                  className="w-full text-center text-[10px] uppercase tracking-[0.25em] font-mono-sos font-bold text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors block"
                >
                  <ArrowLeft size={12} className="inline mr-1.5 -mt-0.5" /> Back to login
                </button>
              </div>
            )
          ) : (
            // EXPERT EMAIL & PASSWORD LOGIN
            <form onSubmit={handleExpertLogin} className="space-y-14">
              <div className="relative group">
                <label className="block text-[10px] font-mono-sos font-bold tracking-[0.3em] uppercase mb-6 text-[var(--text-muted)] group-focus-within:text-[var(--text-primary)] transition-colors">
                  Email Address
                </label>
                <input 
                  type="email"
                  required
                  value={email}
                  onChange={(e) => { setEmail(e.target.value); setError(""); }}
                  className="w-full bg-transparent border-b border-[var(--border)] group-focus-within:border-[var(--text-primary)] transition-colors pb-6 outline-none font-inter text-lg font-light tracking-wide text-[var(--text-primary)] placeholder-[var(--text-faint)]"
                  placeholder="you@example.com"
                />
              </div>
              <div className="relative group">
                <label className="block text-[10px] font-mono-sos font-bold tracking-[0.3em] uppercase mb-6 text-[var(--text-muted)] group-focus-within:text-[var(--text-primary)] transition-colors">
                  Password
                </label>
                <input 
                  type="password"
                  required
                  value={password}
                  onChange={(e) => { setPassword(e.target.value); setError(""); }}
                  className="w-full bg-transparent border-b border-[var(--border)] group-focus-within:border-[var(--text-primary)] transition-colors pb-6 outline-none font-inter text-lg font-light tracking-wide text-[var(--text-primary)] placeholder-[var(--text-faint)]"
                  placeholder="••••••••"
                />
              </div>
              <div className="pt-6">
                <button 
                  type="submit" 
                  disabled={loading}
                  className="w-full bg-[var(--text-primary)] text-[var(--bg-base)] font-mono-sos font-bold tracking-[0.3em] uppercase text-[12px] py-6 rounded-none transition-all hover:opacity-90 disabled:opacity-30 disabled:cursor-not-allowed"
                >
                  {loading ? "Authenticating..." : "Access Dashboard"}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
