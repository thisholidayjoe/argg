import { Router, type IRouter } from "express";
import { pool } from "../lib/db.js";

const router: IRouter = Router();

export const BADGE_DEFINITIONS = [
  { id: "first_log",  label: "First Gratitude", description: "Logged your very first entry",  icon: "star",    milestone: "1 log" },
  { id: "streak_3",   label: "3-Day Streak",    description: "Logged 3 days in a row",        icon: "zap",     milestone: "3-day streak" },
  { id: "streak_10",  label: "10-Day Streak",   description: "Logged 10 days in a row",       icon: "zap",     milestone: "10-day streak" },
  { id: "streak_30",  label: "30-Day Streak",   description: "Logged 30 days in a row",       icon: "award",   milestone: "30-day streak" },
  { id: "streak_100", label: "100-Day Streak",  description: "Logged 100 days in a row",      icon: "award",   milestone: "100-day streak" },
  { id: "logs_30",    label: "30 Logs",         description: "Reached 30 total log entries",  icon: "book",    milestone: "30 logs" },
  { id: "logs_100",   label: "100 Logs",        description: "Reached 100 total log entries", icon: "book",    milestone: "100 logs" },
];

export async function calculateStreak(userId: string): Promise<number> {
  const result = await pool.query(
    `SELECT DISTINCT date::text AS date FROM gratitude_entries WHERE user_id = $1 ORDER BY date DESC`,
    [userId]
  );
  const dates: string[] = result.rows.map((r) => r.date as string);
  if (!dates.length) return 0;

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const todayStr = today.toISOString().split("T")[0];
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayStr = yesterday.toISOString().split("T")[0];

  if (dates[0] !== todayStr && dates[0] !== yesterdayStr) return 0;

  let streak = 1;
  for (let i = 1; i < dates.length; i++) {
    const prev = new Date(dates[i - 1]);
    const curr = new Date(dates[i]);
    const diff = Math.round((prev.getTime() - curr.getTime()) / 86400000);
    if (diff === 1) {
      streak++;
    } else {
      break;
    }
  }
  return streak;
}

export async function checkAndAwardBadges(
  userId: string,
  totalLogs: number,
  streak: number
): Promise<string[]> {
  const existing = await pool.query(
    "SELECT badge_id FROM user_badges WHERE user_id = $1",
    [userId]
  );
  const earned = new Set(existing.rows.map((r) => r.badge_id as string));

  const candidates: string[] = [];
  if (totalLogs >= 1)   candidates.push("first_log");
  if (streak >= 3)      candidates.push("streak_3");
  if (streak >= 10)     candidates.push("streak_10");
  if (streak >= 30)     candidates.push("streak_30");
  if (streak >= 100)    candidates.push("streak_100");
  if (totalLogs >= 30)  candidates.push("logs_30");
  if (totalLogs >= 100) candidates.push("logs_100");

  const newBadges = candidates.filter((b) => !earned.has(b));
  if (newBadges.length > 0) {
    const values = newBadges.map((b, i) => `($1, $${i + 2})`).join(", ");
    await pool.query(
      `INSERT INTO user_badges (user_id, badge_id) VALUES ${values} ON CONFLICT DO NOTHING`,
      [userId, ...newBadges]
    );
  }
  return newBadges;
}

router.get("/rewards/:userId", async (req, res): Promise<void> => {
  const { userId } = req.params;
  if (!userId) {
    res.status(400).json({ error: "Missing userId" });
    return;
  }

  const userRes = await pool.query("SELECT coins FROM users WHERE id = $1", [userId]);
  if (!userRes.rows.length) {
    res.status(404).json({ error: "User not found" });
    return;
  }

  const badgesRes = await pool.query(
    "SELECT badge_id, earned_at FROM user_badges WHERE user_id = $1 ORDER BY earned_at ASC",
    [userId]
  );

  const streak = await calculateStreak(userId);
  const totalRes = await pool.query(
    "SELECT COUNT(*) AS count FROM gratitude_entries WHERE user_id = $1",
    [userId]
  );
  const totalLogs = parseInt(totalRes.rows[0].count as string, 10);

  res.json({
    coins: userRes.rows[0].coins as number,
    streak,
    totalLogs,
    badges: badgesRes.rows.map((r) => ({
      id: r.badge_id as string,
      earnedAt: (r.earned_at as Date).toISOString(),
    })),
    badgeDefinitions: BADGE_DEFINITIONS,
  });
});

export default router;
