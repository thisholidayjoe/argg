export type BadgeDefinition = {
  id: string;
  label: string;
  description: string;
  icon: string;
  milestone: string;
  color: string;
};

export const BADGE_DEFINITIONS: BadgeDefinition[] = [
  { id: "first_log",  label: "First Gratitude", description: "Logged your very first entry",  icon: "star",   milestone: "1 log",          color: "#f0c060" },
  { id: "streak_3",   label: "3-Day Streak",    description: "Logged 3 days in a row",        icon: "zap",    milestone: "3-day streak",   color: "#f59e0b" },
  { id: "streak_10",  label: "10-Day Streak",   description: "Logged 10 days in a row",       icon: "zap",    milestone: "10-day streak",  color: "#f97316" },
  { id: "streak_30",  label: "30-Day Streak",   description: "Logged 30 days in a row",       icon: "award",  milestone: "30-day streak",  color: "#ef4444" },
  { id: "streak_100", label: "100-Day Streak",  description: "Logged 100 days in a row",      icon: "award",  milestone: "100-day streak", color: "#8b5cf6" },
  { id: "logs_30",    label: "30 Logs",         description: "Reached 30 total log entries",  icon: "book",   milestone: "30 logs",        color: "#3b82f6" },
  { id: "logs_100",   label: "100 Logs",        description: "Reached 100 total log entries", icon: "book",   milestone: "100 logs",       color: "#10b981" },
];
