/**
 * The site's public address, with no slash at the end. Set NEXT_PUBLIC_SITE_URL
 * to choose it; otherwise Vercel's production domain is used. Empty when
 * neither is known (on a laptop, say). Server only: the browser has location.origin.
 */
export function siteUrl(): string {
  const set = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  return (set || (vercel ? `https://${vercel}` : "")).replace(/\/$/, "");
}
