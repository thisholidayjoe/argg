import AsyncStorage from "@react-native-async-storage/async-storage";
import React, { createContext, useCallback, useContext, useEffect, useState } from "react";

export type User = {
  id: string;
  email: string;
  phone?: string;
  username: string;
  isAdmin: boolean;
  createdAt: string;
  consentEmail: boolean;
  consentSms: boolean;
  emailVerified: boolean;
  hasSeenOnboarding: boolean;
};

type AuthContextType = {
  user: User | null;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<{ success: boolean; error?: string; pendingVerification?: boolean; unverifiedEmail?: string; unverifiedUserId?: string }>;
  signup: (data: SignupData) => Promise<{ success: boolean; error?: string; userId?: string }>;
  logout: () => Promise<void>;
  updateUsername: (username: string) => Promise<{ success: boolean; error?: string }>;
  updatePassword: (currentPassword: string, newPassword: string) => Promise<{ success: boolean; error?: string }>;
  resetPassword: (email: string, newPassword: string) => Promise<{ success: boolean; error?: string }>;
  loginWithSSO: (provider: "google" | "apple", email: string, displayName?: string) => Promise<{ success: boolean; error?: string }>;
  requestEmailChange: (newEmail: string) => Promise<{ success: boolean; error?: string }>;
  applyEmailChange: (userId: string, newEmail: string) => Promise<{ success: boolean; error?: string }>;
  sendVerificationEmail: (userId: string, email: string) => Promise<{ success: boolean; error?: string }>;
  markEmailVerified: (userId: string) => Promise<{ success: boolean; error?: string; requiresLogin?: boolean }>;
  sendPasswordResetEmail: (email: string) => Promise<{ success: boolean; error?: string }>;
  completeOnboarding: () => Promise<void>;
};

export type SignupData = {
  email: string;
  username: string;
  password: string;
  consentEmail: boolean;
  consentSms?: boolean;
  _skipVerification?: boolean;
  dateOfBirth: string;
};

const AuthContext = createContext<AuthContextType | null>(null);

const CURRENT_USER_KEY = "argg_current_user";

function getApiBase(): string {
  const domain = process.env.EXPO_PUBLIC_DOMAIN;
  if (!domain) throw new Error("EXPO_PUBLIC_DOMAIN not configured");
  return `https://${domain}/api`;
}

async function apiPost(path: string, body: object): Promise<{ ok: boolean; data: Record<string, unknown> }> {
  const base = getApiBase();
  const res = await fetch(`${base}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  return { ok: res.ok, data };
}

async function apiGet(path: string): Promise<{ ok: boolean; data: Record<string, unknown> }> {
  const base = getApiBase();
  const res = await fetch(`${base}${path}`);
  const data = await res.json();
  return { ok: res.ok, data };
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const raw = await AsyncStorage.getItem(CURRENT_USER_KEY);
      if (raw) {
        setUser(JSON.parse(raw));
      }
      setIsLoading(false);
    })();
  }, []);

  const persistUser = useCallback(async (u: User) => {
    await AsyncStorage.setItem(CURRENT_USER_KEY, JSON.stringify(u));
    setUser(u);
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    try {
      const { ok, data } = await apiPost("/auth/login", { email, password });
      if (!data.success) {
        return {
          success: false,
          error: data.error as string | undefined,
          pendingVerification: data.pendingVerification as boolean | undefined,
          unverifiedEmail: data.unverifiedEmail as string | undefined,
          unverifiedUserId: data.unverifiedUserId as string | undefined,
        };
      }
      await persistUser(data.user as User);
      return { success: true };
    } catch {
      return { success: false, error: "Network error. Please check your connection." };
    }
  }, [persistUser]);

  const signup = useCallback(async (data: SignupData) => {
    try {
      const { ok, data: res } = await apiPost("/auth/signup", data);
      if (!res.success) {
        return { success: false, error: res.error as string | undefined };
      }
      if (res.user) {
        await persistUser(res.user as User);
      }
      return { success: true, userId: res.userId as string };
    } catch {
      return { success: false, error: "Network error. Please check your connection." };
    }
  }, [persistUser]);

  const logout = useCallback(async () => {
    await AsyncStorage.removeItem(CURRENT_USER_KEY);
    setUser(null);
  }, []);

  const updateUsername = useCallback(async (username: string) => {
    if (!user) return { success: false, error: "Not logged in" };
    try {
      const { data } = await apiPost("/auth/update-username", { userId: user.id, username });
      if (!data.success) return { success: false, error: data.error as string | undefined };
      await persistUser(data.user as User);
      return { success: true };
    } catch {
      return { success: false, error: "Network error. Please check your connection." };
    }
  }, [user, persistUser]);

  const updatePassword = useCallback(async (currentPassword: string, newPassword: string) => {
    if (!user) return { success: false, error: "Not logged in" };
    try {
      const { data } = await apiPost("/auth/update-password", { userId: user.id, currentPassword, newPassword });
      if (!data.success) return { success: false, error: data.error as string | undefined };
      return { success: true };
    } catch {
      return { success: false, error: "Network error. Please check your connection." };
    }
  }, [user]);

  const resetPassword = useCallback(async (email: string, newPassword: string) => {
    try {
      const { data } = await apiPost("/auth/reset-password", { email, newPassword });
      if (!data.success) return { success: false, error: data.error as string | undefined };
      return { success: true };
    } catch {
      return { success: false, error: "Network error. Please check your connection." };
    }
  }, []);

  const loginWithSSO = useCallback(async (provider: "google" | "apple", email: string, displayName?: string) => {
    const normalised = email.trim().toLowerCase();
    const ssoEmail = `sso_${provider}_${normalised.replace(/[^a-z0-9]/g, "_")}@argg.app`;
    const ssoPassword = `__sso_${provider}__${normalised}`;

    // Try login first (account may already exist)
    try {
      const loginRes = await apiPost("/auth/login", { email: ssoEmail, password: ssoPassword });
      if (loginRes.data.success) {
        await persistUser(loginRes.data.user as User);
        return { success: true };
      }
    } catch {}

    // Create new SSO account
    let username = displayName
      ? displayName.trim().toLowerCase().replace(/\s+/g, "").slice(0, 16)
      : normalised.split("@")[0].replace(/[^a-z0-9]/g, "").slice(0, 12);
    if (!username) username = `${provider}user`;

    return signup({
      email: ssoEmail,
      username,
      password: ssoPassword,
      consentEmail: true,
      consentSms: false,
      _skipVerification: true,
    });
  }, [signup, persistUser]);

  const sendVerificationEmail = useCallback(async (userId: string, email: string) => {
    const domain = process.env.EXPO_PUBLIC_DOMAIN;
    if (!domain) return { success: false, error: "App domain not configured" };
    try {
      const { ok, data } = await apiPost("/verify-email/request", { userId, email, appDomain: domain });
      if (!ok) return { success: false, error: (data.error as string) || "Failed to send verification email" };
      return { success: true };
    } catch {
      return { success: false, error: "Network error. Please try again." };
    }
  }, []);

  const markEmailVerified = useCallback(async (userId: string) => {
    try {
      const { data } = await apiPost("/auth/mark-verified", { userId });
      if (!data.success) return { success: false, error: (data.error as string) || "Account not found" };
      await persistUser(data.user as User);
      return { success: true };
    } catch {
      return { success: false, error: "Network error. Please try again." };
    }
  }, [persistUser]);

  const sendPasswordResetEmail = useCallback(async (email: string) => {
    const domain = process.env.EXPO_PUBLIC_DOMAIN;
    if (!domain) return { success: false, error: "App domain not configured" };
    try {
      const { ok, data } = await apiPost("/reset-password/request", { email: email.trim(), appDomain: domain });
      if (!ok) return { success: false, error: (data.error as string) || "Failed to send reset email" };
      return { success: true };
    } catch {
      return { success: false, error: "Network error. Please try again." };
    }
  }, []);

  const requestEmailChange = useCallback(async (newEmail: string) => {
    if (!user) return { success: false, error: "Not logged in" };
    const domain = process.env.EXPO_PUBLIC_DOMAIN;
    if (!domain) return { success: false, error: "App domain not configured" };
    try {
      const { ok, data } = await apiPost("/email-change/request", {
        userId: user.id,
        currentEmail: user.email,
        newEmail,
        appDomain: domain,
      });
      if (!ok) return { success: false, error: (data.error as string) || "Failed to send confirmation" };
      return { success: true };
    } catch {
      return { success: false, error: "Network error. Please try again." };
    }
  }, [user]);

  const applyEmailChange = useCallback(async (userId: string, newEmail: string) => {
    try {
      const { data } = await apiPost("/auth/apply-email-change", { userId, newEmail });
      if (!data.success) return { success: false, error: data.error as string | undefined };
      if (user && user.id === userId) {
        await persistUser(data.user as User);
      }
      return { success: true };
    } catch {
      return { success: false, error: "Network error. Please try again." };
    }
  }, [user, persistUser]);

  const completeOnboarding = useCallback(async () => {
    if (!user) return;
    try {
      const { data } = await apiPost("/auth/complete-onboarding", { userId: user.id });
      if (data.success && data.user) {
        await persistUser(data.user as User);
      }
    } catch {
    }
  }, [user, persistUser]);

  return (
    <AuthContext.Provider value={{ user, isLoading, login, signup, logout, updateUsername, updatePassword, resetPassword, loginWithSSO, requestEmailChange, applyEmailChange, sendVerificationEmail, markEmailVerified, sendPasswordResetEmail, completeOnboarding }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
