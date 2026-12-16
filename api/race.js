import { readJSON, writeJSON, listPrefix, del, clean, body } from './_store.js';

// Online race rooms stored in Vercel Blob:
//   races/<room>/room.json         -> { seed, host, start, length, created }
//   races/<room>/p-<playerId>.json -> { id, name, car, dist, finished, time, t }
const ROOM_RE = /^[A-Z0-9]{4,6}$/;

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  try {
    const q = req.method === 'GET' ? req.query : await body(req);
    const action = q.action;
    const room = String(q.room || '').toUpperCase();

    if (action === 'create') {
      const code = Math.random().toString(36).slice(2, 7).toUpperCase().replace(/[^A-Z0-9]/g, 'X').padEnd(5, 'Z');
      const data = { code, seed: Math.floor(Math.random() * 1e9), host: clean(q.id, 24), start: 0, length: 3000, created: Date.now() };
      await writeJSON(`races/${code}/room.json`, data);
      return res.status(200).json(data);
    }
    if (!ROOM_RE.test(room)) return res.status(400).json({ error: 'code de salle invalide' });

    const roomData = await readJSON(`races/${room}/room.json`, null);
    if (!roomData) return res.status(404).json({ error: 'salle introuvable' });

    if (action === 'start') {
      if (roomData.host !== clean(q.id, 24)) return res.status(403).json({ error: 'seul l\'hôte peut lancer' });
      roomData.start = Date.now() + 4000;
      await writeJSON(`races/${room}/room.json`, roomData);
      return res.status(200).json(roomData);
    }

    if (action === 'update') {
      const id = clean(q.id, 24);
      if (!id) return res.status(400).json({ error: 'id manquant' });
      const p = {
        id,
        name: clean(q.name) || 'Pilote',
        car: clean(q.car, 24),
        color: /^#[0-9a-fA-F]{6}$/.test(q.color) ? q.color : '#38BDF8',
        dist: Math.max(0, Math.min(1e6, Number(q.dist) || 0)),
        x: Math.max(0, Math.min(1, Number(q.x) || 0.5)),
        finished: !!q.finished,
        time: Number(q.time) || 0,
        t: Date.now(),
      };
      await writeJSON(`races/${room}/p-${id}.json`, p);
    }

    // state (also returned after update)
    const blobs = await listPrefix(`races/${room}/p-`);
    const players = (await Promise.all(blobs.map(async (b) => {
      try { const r = await fetch(`${b.url}?t=${Date.now()}`, { cache: 'no-store' }); return r.ok ? r.json() : null; } catch { return null; }
    }))).filter(Boolean).filter((p) => Date.now() - p.t < 120000);

    // clean old rooms occasionally
    if (Math.random() < 0.05) {
      const all = await listPrefix('races/');
      const old = all.filter((b) => Date.now() - new Date(b.uploadedAt).getTime() > 3600_000).map((b) => b.url);
      if (old.length) await del(old);
    }
    return res.status(200).json({ room: roomData, players, now: Date.now() });
  } catch (e) {
    return res.status(500).json({ error: String(e.message || e) });
  }
}
