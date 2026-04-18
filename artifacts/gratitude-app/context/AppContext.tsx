import AsyncStorage from "@react-native-async-storage/async-storage";
import React, { createContext, useCallback, useContext, useEffect, useState } from "react";

export type GratitudeCategory = "adventure" | "romance" | "grit" | "grace";
export type MoodType = "happy" | "neutral" | "sad" | null;

export type GratitudeEntry = {
  id: string;
  userId: string;
  date: string;
  category: GratitudeCategory;
  text: string;
  reason?: string;
  mood: MoodType;
  createdAt: string;
};

export type Quote = {
  id: string;
  text: string;
  author: string;
  addedAt: string;
};

type AppContextType = {
  entries: GratitudeEntry[];
  quotes: Quote[];
  todayEntry: GratitudeEntry | null;
  currentDailyBg: number;
  addEntry: (entry: Omit<GratitudeEntry, "id" | "createdAt">) => Promise<{ entry: GratitudeEntry; coinsEarned: number; totalCoins: number; newBadges: string[] }>;
  updateEntryMood: (entryId: string, mood: MoodType) => Promise<void>;
  updateEntryText: (entryId: string, text: string) => Promise<void>;
  updateEntry: (entryId: string, fields: { text?: string; reason?: string }) => Promise<void>;
  deleteEntry: (entryId: string) => Promise<void>;
  addQuote: (text: string, author: string) => Promise<void>;
  deleteQuote: (id: string) => Promise<void>;
  getDailyQuote: () => Quote | null;
  refreshEntries: (userId: string) => Promise<void>;
  refreshQuotes: (userId: string) => Promise<void>;
};

const AppContext = createContext<AppContextType | null>(null);

function getApiBase(): string {
  const domain = process.env.EXPO_PUBLIC_DOMAIN;
  if (domain) return `https://${domain}/api`;
  return "/api";
}

function getTodayString() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function getDailyBgIndex(): number {
  const today = getTodayString();
  let hash = 0;
  for (let i = 0; i < today.length; i++) {
    hash = (hash << 5) - hash + today.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash) % 4;
}

async function apiFetch(path: string, options?: RequestInit) {
  const base = getApiBase();
  const res = await fetch(`${base}${path}`, {
    headers: { "Content-Type": "application/json", ...(options?.headers ?? {}) },
    ...options,
  });
  if (!res.ok) throw new Error(`API error ${res.status}`);
  return res.json();
}

export function AppProvider({ children, userId }: { children: React.ReactNode; userId: string }) {
  const [entries, setEntries] = useState<GratitudeEntry[]>([]);
  const [quotes, setQuotes] = useState<Quote[]>([]);
  const [currentDate, setCurrentDate] = useState(getTodayString);

  useEffect(() => {
    const timer = setInterval(() => {
      const newDate = getTodayString();
      setCurrentDate((prev) => (prev !== newDate ? newDate : prev));
    }, 60_000);
    return () => clearInterval(timer);
  }, []);

  const currentDailyBg = getDailyBgIndex();

  const loadEntries = useCallback(async (uid: string) => {
    try {
      const data = await apiFetch(`/entries/${uid}`);
      setEntries(data.entries ?? []);
    } catch {
      setEntries([]);
    }
  }, []);

  const loadQuotes = useCallback(async (uid: string) => {
    try {
      const data = await apiFetch(`/quotes/${uid}`);
      const serverQuotes: Quote[] = (data.quotes ?? []).map((q: { id: string; text: string; author: string; addedAt: string }) => ({
        id: q.id,
        text: q.text,
        author: q.author,
        addedAt: q.addedAt,
      }));
      setQuotes(serverQuotes);
    } catch {
      setQuotes([]);
    }
  }, []);

  useEffect(() => {
    loadEntries(userId);
    loadQuotes(userId);
  }, [userId, loadEntries, loadQuotes]);

  const todayEntry = entries.find((e) => e.date === currentDate) || null;

  const addEntry = useCallback(async (entry: Omit<GratitudeEntry, "id" | "createdAt">) => {
    const id = Date.now().toString() + Math.random().toString(36).substr(2, 9);
    const createdAt = new Date().toISOString();
    const data = await apiFetch("/entries", {
      method: "POST",
      body: JSON.stringify({ ...entry, id, createdAt }),
    });
    const newEntry: GratitudeEntry = data.entry ?? { ...entry, id, createdAt };
    setEntries((prev) => [...prev, newEntry]);
    return {
      entry: newEntry,
      coinsEarned: (data.coinsEarned as number) ?? 0,
      totalCoins: (data.totalCoins as number) ?? 0,
      newBadges: (data.newBadges as string[]) ?? [],
    };
  }, []);

  const updateEntryMood = useCallback(async (entryId: string, mood: MoodType) => {
    await apiFetch(`/entries/${entryId}`, {
      method: "PATCH",
      body: JSON.stringify({ mood }),
    });
    setEntries((prev) => prev.map((e) => e.id === entryId ? { ...e, mood } : e));
  }, []);

  const updateEntryText = useCallback(async (entryId: string, text: string) => {
    await apiFetch(`/entries/${entryId}`, {
      method: "PATCH",
      body: JSON.stringify({ text }),
    });
    setEntries((prev) => prev.map((e) => e.id === entryId ? { ...e, text } : e));
  }, []);

  const updateEntry = useCallback(async (entryId: string, fields: { text?: string; reason?: string }) => {
    await apiFetch(`/entries/${entryId}`, {
      method: "PATCH",
      body: JSON.stringify(fields),
    });
    setEntries((prev) => prev.map((e) => e.id === entryId ? { ...e, ...fields } : e));
  }, []);

  const deleteEntry = useCallback(async (entryId: string) => {
    await apiFetch(`/entries/${entryId}`, { method: "DELETE" });
    setEntries((prev) => prev.filter((e) => e.id !== entryId));
  }, []);

  const addQuote = useCallback(async (text: string, author: string) => {
    const data = await apiFetch("/quotes", {
      method: "POST",
      body: JSON.stringify({ userId, text, author }),
    });
    const newQuote: Quote = {
      id: data.quote?.id ?? Date.now().toString(),
      text,
      author,
      addedAt: data.quote?.addedAt ?? new Date().toISOString(),
    };
    setQuotes((prev) => [...prev, newQuote]);
  }, [userId]);

  const deleteQuote = useCallback(async (id: string) => {
    await apiFetch(`/quotes/${id}`, { method: "DELETE" });
    setQuotes((prev) => prev.filter((q) => q.id !== id));
  }, []);

  const getDailyQuote = useCallback((): Quote | null => {
    if (quotes.length === 0) return null;
    const today = getTodayString();
    let hash = 0;
    for (let i = 0; i < today.length; i++) {
      hash = (hash << 5) - hash + today.charCodeAt(i);
      hash |= 0;
    }
    return quotes[Math.abs(hash) % quotes.length];
  }, [quotes]);

  const refreshEntries = useCallback((uid: string) => loadEntries(uid), [loadEntries]);
  const refreshQuotes = useCallback((uid: string) => loadQuotes(uid), [loadQuotes]);

  return (
    <AppContext.Provider value={{ entries, quotes, todayEntry, currentDailyBg, addEntry, updateEntryMood, updateEntryText, updateEntry, deleteEntry, addQuote, deleteQuote, getDailyQuote, refreshEntries, refreshQuotes }}>
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
}

export { getTodayString };
