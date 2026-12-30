/**
 * Whose dashboard a path belongs to. Matches the section, not any mention of a
 * role: /dashboard/admin/experts is an admin page even though it says "expert".
 */
export function dashboardRole(pathname: string): "client" | "expert" | "admin" {
  const section = pathname.split("/")[2];
  return section === "admin" || section === "expert" ? section : "client";
}
