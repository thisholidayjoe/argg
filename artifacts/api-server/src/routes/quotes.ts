import { Router, type IRouter } from "express";
import { pool } from "../lib/db.js";

const router: IRouter = Router();

const DEFAULT_QUOTES = [
  { id: "q1", text: "Gratitude turns what we have into enough.", author: "Anonymous" },
  { id: "q2", text: "The secret of happiness is to count your blessings while others are adding up their troubles.", author: "William Penn" },
  { id: "q3", text: "Joy is the simplest form of gratitude.", author: "Karl Barth" },
  { id: "q4", text: "Enough is a feast.", author: "Buddhist Proverb" },
  { id: "q5", text: "Walk as if you are kissing the Earth with your feet.", author: "Thich Nhat Hanh" },
  { id: "q6", text: "He is a wise man who does not grieve for the things which he has not, but rejoices for those which he has.", author: "Epictetus" },
];

function rowToQuote(row: Record<string, unknown>) {
  return {
    id: row.id as string,
    userId: row.user_id as string,
    text: row.text as string,
    author: row.author as string,
    addedAt: (row.added_at as Date).toISOString(),
  };
}

router.get("/quotes/:userId", async (req, res): Promise<void> => {
  const { userId } = req.params;
  if (!userId) {
    res.status(400).json({ error: "Missing userId" });
    return;
  }

  let result = await pool.query(
    "SELECT * FROM quotes WHERE user_id = $1 ORDER BY added_at ASC",
    [userId]
  );

  if (result.rows.length === 0) {
    // Seed defaults for this user
    for (const q of DEFAULT_QUOTES) {
      await pool.query(
        `INSERT INTO quotes (id, user_id, text, author, added_at)
         VALUES ($1, $2, $3, $4, NOW())
         ON CONFLICT (id) DO NOTHING`,
        [`${userId}_${q.id}`, userId, q.text, q.author]
      );
    }
    result = await pool.query(
      "SELECT * FROM quotes WHERE user_id = $1 ORDER BY added_at ASC",
      [userId]
    );
  }

  res.json({ quotes: result.rows.map(rowToQuote) });
});

router.post("/quotes", async (req, res): Promise<void> => {
  const { userId, text, author } = req.body;
  if (!userId || !text || !author) {
    res.status(400).json({ error: "Missing required fields" });
    return;
  }
  const id = Date.now().toString() + Math.random().toString(36).substr(2, 9);
  await pool.query(
    "INSERT INTO quotes (id, user_id, text, author, added_at) VALUES ($1, $2, $3, $4, NOW())",
    [id, userId, text, author]
  );
  const result = await pool.query("SELECT * FROM quotes WHERE id = $1", [id]);
  res.json({ quote: result.rows.length ? rowToQuote(result.rows[0]) : null });
});

router.delete("/quotes/:id", async (req, res): Promise<void> => {
  await pool.query("DELETE FROM quotes WHERE id = $1", [req.params.id]);
  res.json({ success: true });
});

export default router;
