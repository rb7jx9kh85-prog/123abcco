import { put, list, del } from '@vercel/blob';

// Read a JSON blob by exact pathname (cache-busted so online data stays fresh).
export async function readJSON(pathname, fallback) {
  const { blobs } = await list({ prefix: pathname, limit: 5 });
  const b = blobs.find((x) => x.pathname === pathname);
  if (!b) return fallback;
  const r = await fetch(`${b.url}?t=${Date.now()}`, { cache: 'no-store' });
  if (!r.ok) return fallback;
  return r.json();
}

export async function writeJSON(pathname, data) {
  await put(pathname, JSON.stringify(data), {
    access: 'public',
    addRandomSuffix: false,
    allowOverwrite: true,
    contentType: 'application/json',
    cacheControlMaxAge: 60,
  });
}

export async function listPrefix(prefix) {
  const out = [];
  let cursor;
  do {
    const res = await list({ prefix, cursor, limit: 1000 });
    out.push(...res.blobs);
    cursor = res.hasMore ? res.cursor : undefined;
  } while (cursor);
  return out;
}

export { del };

export function clean(s, max = 16) {
  return String(s || '').replace(/[^\p{L}\p{N} _\-.]/gu, '').trim().slice(0, max);
}

export async function body(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  try { return JSON.parse(req.body || '{}'); } catch { return {}; }
}
