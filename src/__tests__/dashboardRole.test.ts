import { describe, it, expect } from "vitest";
import { dashboardRole } from "@/lib/dashboardRole";

describe("dashboardRole", () => {
  it("reads the role from the section of the path", () => {
    expect(dashboardRole("/dashboard/client/vault")).toBe("client");
    expect(dashboardRole("/dashboard/expert")).toBe("expert");
    expect(dashboardRole("/dashboard/admin/payouts")).toBe("admin");
    expect(dashboardRole("/dashboard/video-call")).toBe("client");
  });

  it("keeps the admin menu on the admin Experts page", () => {
    expect(dashboardRole("/dashboard/admin/experts")).toBe("admin");
  });
});
