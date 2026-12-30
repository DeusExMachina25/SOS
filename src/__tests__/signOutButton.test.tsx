import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor, cleanup } from "@testing-library/react";

const signOut = vi.hoisted(() => vi.fn());
vi.mock("@/utils/supabase/client", () => ({ supabase: { auth: { signOut } } }));

import SignOutButton from "@/components/dashboard/SignOutButton";

const assign = vi.fn();

beforeEach(() => {
  signOut.mockReset();
  assign.mockReset();
  vi.stubGlobal("location", { assign });
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("SignOutButton", () => {
  it("ends the session on this device, then opens the login page", async () => {
    signOut.mockResolvedValue({ error: null });
    render(<SignOutButton />);
    fireEvent.click(screen.getByRole("button", { name: "Log out" }));
    await waitFor(() => expect(assign).toHaveBeenCalledWith("/login"));
    expect(signOut).toHaveBeenCalledWith({ scope: "local" });
  });

  it("stays put and says so when signing out fails", async () => {
    signOut.mockResolvedValue({ error: new Error("network") });
    render(<SignOutButton />);
    fireEvent.click(screen.getByRole("button", { name: "Log out" }));
    expect((await screen.findByRole("alert")).textContent).toMatch(/still logged in/i);
    expect(assign).not.toHaveBeenCalled();
    expect((screen.getByRole("button", { name: "Log out" }) as HTMLButtonElement).disabled).toBe(false);
  });

  it("keeps its name as an icon-only button", () => {
    render(<SignOutButton iconOnly />);
    expect(screen.getByRole("button", { name: "Log out" }).textContent).toBe("");
  });
});
