export function sameOrigin(req: Request) {
  const origin = req.headers.get("origin");
  const url = new URL(req.url);
  if (origin === url.origin) return true;

  // Next normalizes loopback IPs to localhost in the request URL.
  const host = req.headers.get("host");
  if (url.hostname !== "localhost" || !host || !/^(127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host)) return false;
  return origin === url.protocol + "//" + host;
}
