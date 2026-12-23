import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/data/queries", () => ({
  payWithRazorpay: vi.fn(), payMockRazorpay: vi.fn(), markUpiPaymentSent: vi.fn(), getPaymentForSession: vi.fn(),
}));

import PaymentModal from "@/components/dashboard/PaymentModal";
import PrivacyPage from "@/app/privacy/page";
import TermsPage from "@/app/terms/page";
import RefundsPage from "@/app/refunds/page";
import { BOOKING_STEPS } from "@/config/bookingSteps";
import { PAYMENTS } from "@/config/payments";
import { POST } from "@/app/api/payments/razorpay/order/route";

afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
});

/** Clients pay experts directly. Nothing may promise that SOS holds the money. */
describe("direct payment", () => {
  it("is what the public pages say", () => {
    const text = [PrivacyPage, TermsPage, RefundsPage].map((Page) => renderToStaticMarkup(<Page />)).join(" ") + BOOKING_STEPS.map((s) => s.desc).join(" ");
    expect(text).not.toMatch(/escrow|razorpay|we hold your payment|release it to the expert/i);
    expect(text).toMatch(/directly/);
  });

  const modal = (upi: string | null) =>
    render(<PaymentModal sessionId="s" amountInr={2499} expertName="Shravani Reddy" expertUpiId={upi} onClose={() => {}} />);

  it("is the only choice on the pay screen", () => {
    modal("shravani@upi");
    expect(screen.getByText("shravani@upi")).toBeTruthy();
    expect(screen.queryByText("Pay online")).toBeNull();
    expect(document.body.textContent).not.toMatch(/held|razorpay/i);
  });

  it("tells the client what to do when the expert has no UPI ID", () => {
    modal(null);
    expect(document.body.textContent).toMatch(/hasn't added a UPI ID yet/);
    expect(screen.queryByText(/I've Sent the Payment/)).toBeNull();
  });

  it("is enforced on the server, even with Razorpay keys set", async () => {
    vi.stubEnv("RAZORPAY_KEY_ID", "k");
    vi.stubEnv("RAZORPAY_KEY_SECRET", "s");
    expect(PAYMENTS.onlineCheckout).toBe(false);
    const res = await POST(new Request("http://localhost/api", { method: "POST", body: "{}" }) as never);
    expect(res.status).toBe(503);
  });
});
