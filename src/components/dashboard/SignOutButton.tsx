"use client";

import { useState } from "react";
import { LogOut } from "lucide-react";
import { supabase } from "@/utils/supabase/client";

/** Logs this device out, then loads the login page fresh so no account data stays in memory. */
export default function SignOutButton({ iconOnly = false, className = "" }: { iconOnly?: boolean; className?: string }) {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  const handleSignOut = async () => {
    setBusy(true);
    setFailed(false);
    try {
      // "local" leaves the person's other devices logged in.
      const result = await supabase?.auth.signOut({ scope: "local" });
      if (result?.error) throw result.error;
      window.location.assign("/login");
    } catch (err) {
      console.error("Sign-out failed", err);
      setFailed(true);
      setBusy(false);
    }
  };

  return (
    <div>
      <button
        type="button"
        onClick={handleSignOut}
        disabled={busy}
        aria-label="Log out"
        title={iconOnly ? "Log out" : undefined}
        className={`flex items-center justify-center gap-2 transition-colors disabled:opacity-50 ${className}`}
      >
        <LogOut size={17} strokeWidth={1.75} aria-hidden="true" />
        {!iconOnly && (busy ? "Logging out…" : "Log out")}
      </button>
      {failed && (
        <p role="alert" className="mt-2 text-center text-[12px] text-[var(--color-orange)]">
          {iconOnly ? "Still logged in. Try again." : "You're still logged in. Check your connection and try again."}
        </p>
      )}
    </div>
  );
}
