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
  addEntry: (entry: Omit<GratitudeEntry, "id" | "createdAt">) => Promise<GratitudeEntry>;
  updateEntryMood: (entryId: string, mood: MoodType) => Promise<void>;
  updateEntryText: (entryId: string, text: string) => Promise<void>;
  updateEntry: (entryId: string, fields: { text?: string; reason?: string }) => Promise<void>;
  deleteEntry: (entryId: string) => Promise<void>;
  addQuote: (text: string, author: string) => Promise<void>;
  deleteQuote: (id: string) => Promise<void>;
  getDailyQuote: () => Quote | null;
  refreshEntries: (userId: string) => Promise<void>;
  refreshQuotes: () => Promise<void>;
};

const AppContext = createContext<AppContextType | null>(null);

const ENTRIES_KEY = "argg_entries";
const QUOTES_KEY = "argg_quotes";

const DEFAULT_QUOTES: Quote[] = [
  { id: "q1", text: "Gratitude turns what we have into enough.", author: "Anonymous", addedAt: new Date().toISOString() },
  { id: "q2", text: "The secret of happiness is to count your blessings while others are adding up their troubles.", author: "William Penn", addedAt: new Date().toISOString() },
  { id: "q3", text: "Joy is the simplest form of gratitude.", author: "Karl Barth", addedAt: new Date().toISOString() },
  { id: "q4", text: "Enough is a feast.", author: "Buddhist Proverb", addedAt: new Date().toISOString() },
  { id: "q5", text: "Walk as if you are kissing the Earth with your feet.", author: "Thich Nhat Hanh", addedAt: new Date().toISOString() },
  { id: "q6", text: "He is a wise man who does not grieve for the things which he has not, but rejoices for those which he has.", author: "Epictetus", addedAt: new Date().toISOString() },
];

function getTodayString() {
  // Use local date parts — toISOString() returns UTC which can be a different
  // calendar day than the device's local date (e.g. 8 PM EST = next day UTC).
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

export function AppProvider({ children, userId }: { children: React.ReactNode; userId: string }) {
  const [entries, setEntries] = useState<GratitudeEntry[]>([]);
  const [quotes, setQuotes] = useState<Quote[]>([]);
  // Reactive local date — refreshes every minute so the screen resets at midnight
  // even when the app is left open overnight.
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
    const raw = await AsyncStorage.getItem(ENTRIES_KEY);
    if (raw) {
      const all: GratitudeEntry[] = JSON.parse(raw);
      setEntries(all.filter((e) => e.userId === uid));
    }
  }, []);

  const loadQuotes = useCallback(async () => {
    const raw = await AsyncStorage.getItem(QUOTES_KEY);
    if (raw) {
      const q: Quote[] = JSON.parse(raw);
      setQuotes(q.length > 0 ? q : DEFAULT_QUOTES);
    } else {
      setQuotes(DEFAULT_QUOTES);
      await AsyncStorage.setItem(QUOTES_KEY, JSON.stringify(DEFAULT_QUOTES));
    }
  }, []);

  useEffect(() => {
    loadEntries(userId);
    loadQuotes();
  }, [userId, loadEntries, loadQuotes]);

  const todayEntry = entries.find((e) => e.date === currentDate) || null;

  const addEntry = useCallback(async (entry: Omit<GratitudeEntry, "id" | "createdAt">) => {
    const newEntry: GratitudeEntry = {
      ...entry,
      id: Date.now().toString() + Math.random().toString(36).substr(2, 9),
      createdAt: new Date().toISOString(),
    };
    const raw = await AsyncStorage.getItem(ENTRIES_KEY);
    const all: GratitudeEntry[] = raw ? JSON.parse(raw) : [];
    const updated = [...all, newEntry];
    await AsyncStorage.setItem(ENTRIES_KEY, JSON.stringify(updated));
    setEntries((prev) => [...prev, newEntry]);
    return newEntry;
  }, []);

  const updateEntryMood = useCallback(async (entryId: string, mood: MoodType) => {
    const raw = await AsyncStorage.getItem(ENTRIES_KEY);
    const all: GratitudeEntry[] = raw ? JSON.parse(raw) : [];
    const updated = all.map((e) => e.id === entryId ? { ...e, mood } : e);
    await AsyncStorage.setItem(ENTRIES_KEY, JSON.stringify(updated));
    setEntries((prev) => prev.map((e) => e.id === entryId ? { ...e, mood } : e));
  }, []);

  const updateEntryText = useCallback(async (entryId: string, text: string) => {
    const raw = await AsyncStorage.getItem(ENTRIES_KEY);
    const all: GratitudeEntry[] = raw ? JSON.parse(raw) : [];
    const updated = all.map((e) => e.id === entryId ? { ...e, text } : e);
    await AsyncStorage.setItem(ENTRIES_KEY, JSON.stringify(updated));
    setEntries((prev) => prev.map((e) => e.id === entryId ? { ...e, text } : e));
  }, []);

  const updateEntry = useCallback(async (entryId: string, fields: { text?: string; reason?: string }) => {
    const raw = await AsyncStorage.getItem(ENTRIES_KEY);
    const all: GratitudeEntry[] = raw ? JSON.parse(raw) : [];
    const updated = all.map((e) => e.id === entryId ? { ...e, ...fields } : e);
    await AsyncStorage.setItem(ENTRIES_KEY, JSON.stringify(updated));
    setEntries((prev) => prev.map((e) => e.id === entryId ? { ...e, ...fields } : e));
  }, []);

  const deleteEntry = useCallback(async (entryId: string) => {
    const raw = await AsyncStorage.getItem(ENTRIES_KEY);
    const all: GratitudeEntry[] = raw ? JSON.parse(raw) : [];
    const updated = all.filter((e) => e.id !== entryId);
    await AsyncStorage.setItem(ENTRIES_KEY, JSON.stringify(updated));
    setEntries((prev) => prev.filter((e) => e.id !== entryId));
  }, []);

  const addQuote = useCallback(async (text: string, author: string) => {
    const newQuote: Quote = {
      id: Date.now().toString() + Math.random().toString(36).substr(2, 9),
      text,
      author,
      addedAt: new Date().toISOString(),
    };
    const updated = [...quotes, newQuote];
    await AsyncStorage.setItem(QUOTES_KEY, JSON.stringify(updated));
    setQuotes(updated);
  }, [quotes]);

  const deleteQuote = useCallback(async (id: string) => {
    const updated = quotes.filter((q) => q.id !== id);
    await AsyncStorage.setItem(QUOTES_KEY, JSON.stringify(updated));
    setQuotes(updated);
  }, [quotes]);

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
  const refreshQuotes = useCallback(() => loadQuotes(), [loadQuotes]);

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
