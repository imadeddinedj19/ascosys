export function traceUrl(value: string, storageUrl: (path: string) => string) {
  const path = value.trim();
  if (!path || path.startsWith("/") || /[\\\u0000-\u001f]/.test(path)) return null;
  if (!/^[a-z][a-z0-9+.-]*:/i.test(path)) return storageUrl(path);
  try {
    const url = new URL(path);
    if (url.protocol !== "https:" || url.username || url.password) return null;
    if (["drive.google.com", "docs.google.com"].includes(url.hostname)) return url.href;
    const base = new URL(storageUrl("probe"));
    if (url.origin === base.origin && url.pathname.startsWith("/storage/v1/object/public/traces/")) return url.href;
  } catch {
    return null;
  }
  return null;
}
