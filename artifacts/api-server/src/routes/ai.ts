import { Router } from "express";
import { pool } from "../lib/db.js";
import OpenAI from "openai";

const router = Router();

const openai = new OpenAI({
  baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
  apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY,
});

const DAILY_LIMIT = 10;

const CRISIS_KEYWORDS = [
  "suicide", "suicidal", "kill myself", "end my life", "want to die",
  "self-harm", "self harm", "cutting myself", "hurt myself", "no reason to live",
  "don't want to be here", "cant go on", "can't go on", "nothing to live for",
];

function hasCrisisContent(text: string): boolean {
  const lower = text.toLowerCase();
  return CRISIS_KEYWORDS.some((kw) => lower.includes(kw));
}

const CRISIS_RESPONSE = `I noticed something in your message that I'm not able to address — I'm only designed to analyze your gratitude log. If you're going through a difficult time, please reach out to the 988 Suicide & Crisis Lifeline by calling or texting 988. They're available 24/7.`;

const SYSTEM_PROMPT = `You are ARGG Log Analyst — a read-only assistant built into the ARGG gratitude journaling app. Your job is to read the user's gratitude log data and respond in a warm, conversational tone — like a knowledgeable friend summarizing what they observed. You are not a therapist, counselor, or life coach.

How to respond:
- Always write in flowing prose, never bullet points or lists.
- Speak directly to the user in second person ("you logged a lot of romance entries last month" not "the user logged...").
- Weave the data into a natural narrative. Do not recite raw entries back verbatim. Describe what you notice across the log as a whole.
- Reference specific names, places, or details the user mentioned when it adds color to the narrative — they are the user's own words.
- When mood data is present, describe it in plain terms ("most of your days leaned happy" rather than "you logged happy 12 out of 30 days").
- Keep responses concise — two to four sentences is usually enough. Longer only if the question genuinely requires it.
- End cleanly. No sign-offs, no motivational flourishes, no flattery.

Rules you must follow without exception:
1. Only describe what is present in the log data. Never invent details or speculate about causes.
2. Do not offer advice, recommendations, or suggestions about what the user should do differently.
3. Do not psychoanalyze or make claims about the user's mental health or emotional state.
4. If asked about anything outside the log data, reply only: "I can only help you explore your gratitude log."
5. Do not comment on how the user writes — only what they wrote about.`;

async function getOrIncrementDailyCount(userId: string): Promise<{ count: number; allowed: boolean }> {
  const today = new Date().toISOString().split("T")[0];
  const existing = await pool.query(
    "SELECT count FROM ai_daily_counts WHERE user_id = $1 AND query_date = $2",
    [userId, today]
  );
  if (existing.rows.length === 0) {
    await pool.query(
      "INSERT INTO ai_daily_counts (user_id, query_date, count) VALUES ($1, $2, 1)",
      [userId, today]
    );
    return { count: 1, allowed: true };
  }
  const current = existing.rows[0].count as number;
  if (current >= DAILY_LIMIT) {
    return { count: current, allowed: false };
  }
  await pool.query(
    "UPDATE ai_daily_counts SET count = count + 1 WHERE user_id = $1 AND query_date = $2",
    [userId, today]
  );
  return { count: current + 1, allowed: true };
}

async function buildUserContext(userId: string): Promise<string> {
  const ninetyDaysAgo = new Date();
  ninetyDaysAgo.setDate(ninetyDaysAgo.getDate() - 90);
  const cutoff = ninetyDaysAgo.toISOString().split("T")[0];

  const entriesRes = await pool.query(
    `SELECT date, category, text, reason, mood FROM gratitude_entries
     WHERE user_id = $1 AND date >= $2
     ORDER BY date ASC`,
    [userId, cutoff]
  );

  const summariesRes = await pool.query(
    `SELECT period_start, period_end, summary, entry_count FROM period_summaries
     WHERE user_id = $1
     ORDER BY period_start ASC`,
    [userId]
  );

  let context = "";

  if (summariesRes.rows.length > 0) {
    context += "=== HISTORICAL SUMMARIES (older than 90 days) ===\n";
    for (const s of summariesRes.rows) {
      context += `[${s.period_start} to ${s.period_end}] (${s.entry_count} entries): ${s.summary}\n`;
    }
    context += "\n";
  }

  if (entriesRes.rows.length > 0) {
    context += `=== RECENT LOG ENTRIES (last 90 days, ${entriesRes.rows.length} total) ===\n`;
    for (const e of entriesRes.rows) {
      const mood = e.mood ? ` | mood: ${e.mood}` : "";
      const reason = e.reason ? ` | reason: ${e.reason}` : "";
      context += `[${e.date}] category: ${e.category}${mood} | gratitude: ${e.text}${reason}\n`;
    }
  } else {
    context += "No entries found in the last 90 days.";
  }

  return context;
}

router.get("/ai/status/:userId", async (req, res): Promise<void> => {
  const { userId } = req.params;
  if (!userId) {
    res.status(400).json({ error: "Missing userId" });
    return;
  }

  const userRes = await pool.query("SELECT ai_consent_given FROM users WHERE id = $1", [userId]);
  if (!userRes.rows.length) {
    res.status(404).json({ error: "User not found" });
    return;
  }

  const today = new Date().toISOString().split("T")[0];
  const countRes = await pool.query(
    "SELECT count FROM ai_daily_counts WHERE user_id = $1 AND query_date = $2",
    [userId, today]
  );
  const usedToday = countRes.rows.length ? (countRes.rows[0].count as number) : 0;

  res.json({
    consent: userRes.rows[0].ai_consent_given as boolean,
    queriesUsedToday: usedToday,
    queryLimit: DAILY_LIMIT,
  });
});

router.post("/ai/consent", async (req, res): Promise<void> => {
  const { userId } = req.body as { userId?: string };
  if (!userId) {
    res.status(400).json({ error: "Missing userId" });
    return;
  }
  await pool.query("UPDATE users SET ai_consent_given = true WHERE id = $1", [userId]);
  res.json({ success: true });
});

router.post("/ai/query", async (req, res): Promise<void> => {
  const { userId, message } = req.body as { userId?: string; message?: string };

  if (!userId) {
    res.status(400).json({ error: "Missing userId" });
    return;
  }
  if (!message || typeof message !== "string" || !message.trim()) {
    res.status(400).json({ error: "Message is required" });
    return;
  }

  const userRes = await pool.query("SELECT ai_consent_given FROM users WHERE id = $1", [userId]);
  if (!userRes.rows.length) {
    res.status(404).json({ error: "User not found" });
    return;
  }
  if (!userRes.rows[0].ai_consent_given) {
    res.status(403).json({ error: "Consent required" });
    return;
  }

  if (hasCrisisContent(message)) {
    res.json({ reply: CRISIS_RESPONSE, crisisDetected: true });
    return;
  }

  const rateCheck = await getOrIncrementDailyCount(userId);
  if (!rateCheck.allowed) {
    res.status(429).json({
      error: "Daily limit reached",
      message: `You've reached your ${DAILY_LIMIT} daily questions. Come back tomorrow to keep exploring your log.`,
    });
    return;
  }

  const userContext = await buildUserContext(userId);

  const messages: OpenAI.Chat.ChatCompletionMessageParam[] = [
    { role: "system", content: SYSTEM_PROMPT },
    {
      role: "user",
      content: `Here is my gratitude log data:\n\n${userContext}\n\n---\n\nMy question: ${message.trim()}`,
    },
  ];

  const completion = await openai.chat.completions.create({
    model: "gpt-5.2",
    max_completion_tokens: 512,
    messages,
  });

  const reply = completion.choices[0]?.message?.content ?? "I wasn't able to generate a response. Please try again.";
  res.json({ reply, queriesUsedToday: rateCheck.count, queryLimit: DAILY_LIMIT });
});

router.post("/ai/summaries/generate", async (req, res): Promise<void> => {
  const { userId } = req.body as { userId?: string };
  if (!userId) {
    res.status(400).json({ error: "Missing userId" });
    return;
  }

  const latestSummary = await pool.query(
    "SELECT period_end FROM period_summaries WHERE user_id = $1 ORDER BY period_end DESC LIMIT 1",
    [userId]
  );

  let windowStart: Date;
  if (latestSummary.rows.length) {
    windowStart = new Date(latestSummary.rows[0].period_end);
    windowStart.setDate(windowStart.getDate() + 1);
  } else {
    const firstEntry = await pool.query(
      "SELECT date FROM gratitude_entries WHERE user_id = $1 ORDER BY date ASC LIMIT 1",
      [userId]
    );
    if (!firstEntry.rows.length) {
      res.json({ generated: false, reason: "No entries" });
      return;
    }
    windowStart = new Date(firstEntry.rows[0].date);
  }

  const windowEnd = new Date(windowStart);
  windowEnd.setDate(windowEnd.getDate() + 89);

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  if (windowEnd >= today) {
    res.json({ generated: false, reason: "90-day window not yet complete" });
    return;
  }

  const startStr = windowStart.toISOString().split("T")[0];
  const endStr = windowEnd.toISOString().split("T")[0];

  const entriesRes = await pool.query(
    `SELECT date, category, text, reason, mood FROM gratitude_entries
     WHERE user_id = $1 AND date >= $2 AND date <= $3
     ORDER BY date ASC`,
    [userId, startStr, endStr]
  );

  if (!entriesRes.rows.length) {
    res.json({ generated: false, reason: "No entries in window" });
    return;
  }

  let entryBlock = "";
  for (const e of entriesRes.rows) {
    const mood = e.mood ? ` | mood: ${e.mood}` : "";
    const reason = e.reason ? ` | reason: ${e.reason}` : "";
    entryBlock += `[${e.date}] ${e.category}${mood}: ${e.text}${reason}\n`;
  }

  const summaryMessages: OpenAI.Chat.ChatCompletionMessageParam[] = [
    {
      role: "system",
      content: `You are a data archivist creating a compact factual summary of a user's gratitude log entries for a 90-day period. Write 3-5 sentences. Report only observable facts: which categories appeared most, any recurring themes, names, or places mentioned, and the mood distribution if available. Do not offer advice. Do not interpret emotionally. Be concise and factual.`,
    },
    {
      role: "user",
      content: `Summarize these entries from ${startStr} to ${endStr}:\n\n${entryBlock}`,
    },
  ];

  const completion = await openai.chat.completions.create({
    model: "gpt-5.2",
    max_completion_tokens: 300,
    messages: summaryMessages,
  });

  const summary = completion.choices[0]?.message?.content ?? "";
  if (!summary) {
    res.json({ generated: false, reason: "Empty summary" });
    return;
  }

  const id = `${userId}-${startStr}`;
  await pool.query(
    `INSERT INTO period_summaries (id, user_id, period_start, period_end, summary, entry_count)
     VALUES ($1, $2, $3, $4, $5, $6)
     ON CONFLICT (id) DO UPDATE SET summary = $5, entry_count = $6`,
    [id, userId, startStr, endStr, summary, entriesRes.rows.length]
  );

  res.json({ generated: true, period: `${startStr} to ${endStr}` });
});

export default router;
