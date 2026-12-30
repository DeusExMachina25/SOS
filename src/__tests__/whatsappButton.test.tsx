import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";

afterEach(cleanup);

let pathname = "/";
vi.mock("next/navigation", () => ({ usePathname: () => pathname }));

import WhatsAppButton, { whatsappGreeting } from "@/components/layout/WhatsAppButton";
import { whatsappChatUrl } from "@/lib/site";

describe("whatsappChatUrl", () => {
  it("is null until a number is set", () => {
    expect(whatsappChatUrl("hi", "")).toBeNull();
  });
  it("builds a wa.me link with the first message typed in", () => {
    expect(whatsappChatUrl("Hi SOS, a question?", "919876543210")).toBe(
      "https://wa.me/919876543210?text=Hi%20SOS%2C%20a%20question%3F",
    );
    expect(whatsappChatUrl(undefined, "919876543210")).toBe("https://wa.me/919876543210");
  });
});

describe("WhatsAppButton", () => {
  it("renders nothing without a number", () => {
    pathname = "/";
    const { container } = render(<WhatsAppButton number="" />);
    expect(container.innerHTML).toBe("");
  });

  it("links to the number with a page-specific greeting", () => {
    pathname = "/quote-check";
    render(<WhatsAppButton number="919876543210" />);
    const link = screen.getByRole("link", { name: /whatsapp/i });
    expect(link.getAttribute("href")).toBe(whatsappChatUrl(whatsappGreeting("/quote-check"), "919876543210"));
    expect(link.getAttribute("target")).toBe("_blank");
  });

  it.each(["/dashboard/client", "/sketch", "/login"])("stays off %s", (p) => {
    pathname = p;
    const { container } = render(<WhatsAppButton number="919876543210" />);
    expect(container.innerHTML).toBe("");
  });
});
