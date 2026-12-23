/**
 * HOW CLIENTS PAY.
 *
 * Direct: the client sends the fee straight to the expert's own UPI ID, and
 * the expert confirms it arrived. SOS never holds the money.
 *
 * `onlineCheckout` is the old Razorpay route, where the fee is collected by SOS
 * and passed on later. It is off, on the pay screen and on the server. Before
 * turning it on, the Terms, Privacy and Refunds pages must say so again.
 */
export const PAYMENTS = {
  onlineCheckout: false as boolean,
};
