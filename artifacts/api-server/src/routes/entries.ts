import { Router, type IRouter } from "express";
import { pool } from "../lib/db.js";
import { calculateStreak, checkAndAwardBadges } from "./rewards.js";

const router: IRouter = Router();

type GratitudeEntry = {
  id: string;
  userId: string;
  date: string;
  category: string;
  text: string;
  reason?: string;
  mood: string | null;
  createdAt: string;
};

function rowToEntry(row: Record<string, unknown>): GratitudeEntry {
  return {
    id: row.id as string,
    userId: row.user_id as string,
    date: row.date as string,
    category: row.category as string,
    text: row.text as string,
    reason: (row.reason as string) ?? undefined,
    mood: (row.mood as string) ?? null,
    createdAt: (row.created_at as Date).toISOString(),
  };
}

router.get("/entries/:userId", async (req, res): Promise<void> => {
  const { userId } = req.params;
  if (!userId) {
    res.status(400).json({ error: "Missing userId" });
    return;
  }
  const result = await pool.query(
    "SELECT * FROM gratitude_entries WHERE user_id = $1 ORDER BY created_at ASC",
    [userId]
  );
  res.json({ entries: result.rows.map(rowToEntry) });
});

router.post("/entries", async (req, res): Promise<void> => {
  const { id, userId, date, category, text, reason, mood, createdAt } = req.body;
  if (!id || !userId || !date || !category || !text) {
    res.status(400).json({ error: "Missing required fields" });
    return;
  }

  const insertResult = await pool.query(
    `INSERT INTO gratitude_entries (id, user_id, date, category, text, reason, mood, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     ON CONFLICT (id) DO NOTHING
     RETURNING id`,
    [id, userId, date, category, text, reason ?? null, mood ?? null, createdAt ?? new Date().toISOString()]
  );

  const isNewEntry = insertResult.rows.length > 0;
  let coinsEarned = 0;
  let totalCoins = 0;
  let newBadges: string[] = [];

  if (isNewEntry) {
    const prevEntriesOnDateRes = await pool.query(
      "SELECT COUNT(*) AS count FROM gratitude_entries WHERE user_id = $1 AND date = $2 AND id != $3",
      [userId, date, id]
    );
    const isFirstEntryToday = parseInt(prevEntriesOnDateRes.rows[0].count as string, 10) === 0;

    if (isFirstEntryToday) {
      const coinRes = await pool.query(
        "UPDATE users SET coins = coins + 1 WHERE id = $1 RETURNING coins",
        [userId]
      );
      totalCoins = coinRes.rows[0]?.coins ?? 0;
      coinsEarned = 1;
    } else {
      const coinRes = await pool.query("SELECT coins FROM users WHERE id = $1", [userId]);
      totalCoins = coinRes.rows[0]?.coins ?? 0;
    }

    const totalRes = await pool.query(
      "SELECT COUNT(*) AS count FROM gratitude_entries WHERE user_id = $1",
      [userId]
    );
    const totalLogs = parseInt(totalRes.rows[0].count as string, 10);
    const streak = await calculateStreak(userId);
    newBadges = await checkAndAwardBadges(userId, totalLogs, streak);
  } else {
    const coinRes = await pool.query("SELECT coins FROM users WHERE id = $1", [userId]);
    totalCoins = coinRes.rows[0]?.coins ?? 0;
  }

  const result = await pool.query("SELECT * FROM gratitude_entries WHERE id = $1", [id]);
  res.json({
    entry: result.rows.length ? rowToEntry(result.rows[0]) : null,
    coinsEarned,
    totalCoins,
    newBadges,
  });
});

router.patch("/entries/:id", async (req, res): Promise<void> => {
  const { id } = req.params;
  const { text, reason, mood } = req.body;

  const sets: string[] = [];
  const values: unknown[] = [];
  let idx = 1;

  if (text !== undefined) { sets.push(`text = $${idx++}`); values.push(text); }
  if (reason !== undefined) { sets.push(`reason = $${idx++}`); values.push(reason); }
  if (mood !== undefined) { sets.push(`mood = $${idx++}`); values.push(mood); }

  if (sets.length === 0) {
    res.status(400).json({ error: "No fields to update" });
    return;
  }
  values.push(id);
  await pool.query(`UPDATE gratitude_entries SET ${sets.join(", ")} WHERE id = $${idx}`, values);
  const result = await pool.query("SELECT * FROM gratitude_entries WHERE id = $1", [id]);
  res.json({ entry: result.rows.length ? rowToEntry(result.rows[0]) : null });
});

router.delete("/entries/:id", async (req, res): Promise<void> => {
  const { id } = req.params;
  await pool.query("DELETE FROM gratitude_entries WHERE id = $1", [id]);
  res.json({ success: true });
});

export default router;
