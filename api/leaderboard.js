import { readJSON, writeJSON, clean, body } from './_store.js';

const PATH = 'leaderboard/scores.json';
const MODES = ['classic', 'chrono', 'race'];

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  try {
    const board = await readJSON(PATH, { classic: [], chrono: [], race: [] });
    if (req.method === 'GET') return res.status(200).json(board);
    if (req.method !== 'POST') return res.status(405).end();

    const b = await body(req);
    const mode = MODES.includes(b.mode) ? b.mode : 'classic';
    const name = clean(b.name) || 'Pilote';
    const score = Math.floor(Number(b.score));
    // race mode: lower time is better; others: higher distance is better
    if (!Number.isFinite(score) || score <= 0 || score > 10_000_000) {
      return res.status(400).json({ error: 'score invalide' });
    }
    const entry = { name, score, car: clean(b.car, 24), date: Date.now() };
    const list = board[mode] || [];
    const existing = list.find((e) => e.name === name);
    const better = (a, c) => (mode === 'race' ? a < c : a > c);
    if (existing) {
      if (better(score, existing.score)) Object.assign(existing, entry);
    } else list.push(entry);
    list.sort((a, c) => (mode === 'race' ? a.score - c.score : c.score - a.score));
    board[mode] = list.slice(0, 50);
    await writeJSON(PATH, board);
    return res.status(200).json(board);
  } catch (e) {
    return res.status(500).json({ error: String(e.message || e) });
  }
}
