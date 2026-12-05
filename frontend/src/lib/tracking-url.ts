// Public client tracking page. Must match the route: /docuwiment/track/:token
const TRACKING_PATH = "/document/track";

/** Public link the client opens (or scans) to follow their document. */
export function buildTrackingUrl(token: string) {
  const base: string = import.meta.env.VITE_PUBLIC_APP_URL ?? window.location.origin;
  return `${base.replace(/\/$/, "")}${TRACKING_PATH}/${encodeURIComponent(token)}`;
}
