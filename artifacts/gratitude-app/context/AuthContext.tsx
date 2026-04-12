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
};

export type SignupData = {
  email: string;
  username: string;
  password: string;
  consentEmail: boolean;
  consentSms?: boolean;
  _skipVerification?: boolean;
};

const AuthContext = createContext<AuthContextType | null>(null);

const USERS_KEY = "argg_users";
const CURRENT_USER_KEY = "argg_current_user";
const ADMIN_EMAIL = "jfreeman@digitopia.agency";

async function getUsers(): Promise<Array<User & { password: string }>> {
  const raw = await AsyncStorage.getItem(USERS_KEY);
  if (!raw) return [];
  return JSON.parse(raw);
}

async function saveUsers(users: Array<User & { password: string }>) {
  await AsyncStorage.setItem(USERS_KEY, JSON.stringify(users));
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
    const users = await getUsers();
    const identifier = email.toLowerCase().trim();
    const found = users.find(
      (u) =>
        (u.email.toLowerCase() === identifier || u.username.toLowerCase() === identifier) &&
        u.password === password
    );
    if (!found) return { success: false, error: "Invalid email, username, or password" };
    if (found.emailVerified === false) {
      const domain = process.env.EXPO_PUBLIC_DOMAIN;
      let serverVerified = false;
      if (domain) {
        try {
          const res = await fetch(`https://${domain}/api/verify-email/check?userId=${encodeURIComponent(found.id)}`);
          const data = await res.json();
          serverVerified = data.verified === true;
        } catch {}
      }
      if (serverVerified) {
        const updated = users.map((u) => u.id === found.id ? { ...u, emailVerified: true } : u);
        await saveUsers(updated);
        const { password: _p, ...safeUser } = { ...found, emailVerified: true };
        await persistUser(safeUser);
        return { success: true };
      }
      return { success: false, pendingVerification: true, unverifiedEmail: found.email, unverifiedUserId: found.id, error: "Please verify your email address before logging in." };
    }
    const { password: _p, ...safeUser } = found;
    await persistUser(safeUser);
    return { success: true };
  }, [persistUser]);

  const signup = useCallback(async (data: SignupData) => {
    const users = await getUsers();
    if (users.find((u) => u.email.toLowerCase() === data.email.toLowerCase())) {
      return { success: false, error: "An account with this email already exists" };
    }
    if (users.find((u) => u.username.toLowerCase() === data.username.toLowerCase())) {
      return { success: false, error: "This username is already taken" };
    }
    const verified = data._skipVerification === true;
    const newUser: User & { password: string } = {
      id: Date.now().toString() + Math.random().toString(36).substr(2, 9),
      email: data.email,
      username: data.username,
      password: data.password,
      isAdmin: data.email.toLowerCase() === ADMIN_EMAIL,
      createdAt: new Date().toISOString(),
      consentEmail: data.consentEmail,
      consentSms: data.consentSms,
      emailVerified: verified,
    };
    await saveUsers([...users, newUser]);
    if (verified) {
      const { password: _p, ...safeUser } = newUser;
      await persistUser(safeUser);
    }
    return { success: true, userId: newUser.id };
  }, [persistUser]);

  const logout = useCallback(async () => {
    await AsyncStorage.removeItem(CURRENT_USER_KEY);
    setUser(null);
  }, []);

  const updateUsername = useCallback(async (username: string) => {
    if (!user) return { success: false, error: "Not logged in" };
    const users = await getUsers();
    const conflict = users.find((u) => u.username.toLowerCase() === username.toLowerCase() && u.id !== user.id);
    if (conflict) return { success: false, error: "Username already taken" };
    const updated = users.map((u) => u.id === user.id ? { ...u, username } : u);
    await saveUsers(updated);
    const updatedUser = { ...user, username };
    await persistUser(updatedUser);
    return { success: true };
  }, [user, persistUser]);

  const updatePassword = useCallback(async (currentPassword: string, newPassword: string) => {
    if (!user) return { success: false, error: "Not logged in" };
    const users = await getUsers();
    const found = users.find((u) => u.id === user.id);
    if (!found || found.password !== currentPassword) return { success: false, error: "Current password is incorrect" };
    const updated = users.map((u) => u.id === user.id ? { ...u, password: newPassword } : u);
    await saveUsers(updated);
    return { success: true };
  }, [user]);

  const resetPassword = useCallback(async (email: string, newPassword: string) => {
    const users = await getUsers();
    const found = users.find((u) => u.email.toLowerCase() === email.trim().toLowerCase());
    if (!found) return { success: false, error: "No account found with that email address." };
    if (found.password.startsWith("__sso_")) {
      return { success: false, error: "This account uses Google or Apple sign-in and does not have a password." };
    }
    const updated = users.map((u) =>
      u.id === found.id ? { ...u, password: newPassword } : u
    );
    await saveUsers(updated);
    return { success: true };
  }, []);

  const loginWithSSO = useCallback(async (provider: "google" | "apple", email: string, displayName?: string) => {
    const normalised = email.trim().toLowerCase();
    const ssoEmail = `sso_${provider}_${normalised.replace(/[^a-z0-9]/g, "_")}@argg.app`;
    const ssoPassword = `__sso_${provider}__${normalised}`;

    const users = await getUsers();
    const existing = users.find((u) => u.email === ssoEmail);
    if (existing) {
      const { password: _p, ...safeUser } = existing;
      await persistUser(safeUser);
      return { success: true };
    }

    let username = displayName
      ? displayName.trim().toLowerCase().replace(/\s+/g, "").slice(0, 16)
      : normalised.split("@")[0].replace(/[^a-z0-9]/g, "").slice(0, 12);
    if (!username) username = `${provider}user`;
    if (users.find((u) => u.username.toLowerCase() === username.toLowerCase())) {
      username = `${username}${Date.now().toString().slice(-4)}`;
    }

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
      const res = await fetch(`https://${domain}/api/verify-email/request`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, email, appDomain: domain }),
      });
      const data = await res.json();
      if (!res.ok) return { success: false, error: data.error || "Failed to send verification email" };
      return { success: true };
    } catch {
      return { success: false, error: "Network error. Please try again." };
    }
  }, []);

  const markEmailVerified = useCallback(async (userId: string) => {
    const users = await getUsers();
    const found = users.find((u) => u.id === userId);
    if (!found) {
      const domain = process.env.EXPO_PUBLIC_DOMAIN;
      if (domain) {
        try {
          const res = await fetch(`https://${domain}/api/verify-email/check?userId=${encodeURIComponent(userId)}`);
          const data = await res.json();
          if (data.verified) {
            return { success: true, requiresLogin: true };
          }
        } catch {}
      }
      return { success: false, error: "Account not found" };
    }
    const updated = users.map((u) => u.id === userId ? { ...u, emailVerified: true } : u);
    await saveUsers(updated);
    const { password: _p, ...safeUser } = { ...found, emailVerified: true };
    await persistUser(safeUser);
    return { success: true };
  }, [persistUser]);

  const sendPasswordResetEmail = useCallback(async (email: string) => {
    const domain = process.env.EXPO_PUBLIC_DOMAIN;
    if (!domain) return { success: false, error: "App domain not configured" };
    const users = await getUsers();
    const found = users.find((u) => u.email.toLowerCase() === email.trim().toLowerCase());
    if (!found || found.password?.startsWith("__sso_")) {
      return { success: true };
    }
    try {
      const res = await fetch(`https://${domain}/api/reset-password/request`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), appDomain: domain }),
      });
      const data = await res.json();
      if (!res.ok) return { success: false, error: data.error || "Failed to send reset email" };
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
      const res = await fetch(`https://${domain}/api/email-change/request`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: user.id,
          currentEmail: user.email,
          newEmail,
          appDomain: domain,
        }),
      });
      const data = await res.json();
      if (!res.ok) return { success: false, error: data.error || "Failed to send confirmation" };
      return { success: true };
    } catch {
      return { success: false, error: "Network error. Please try again." };
    }
  }, [user]);

  const applyEmailChange = useCallback(async (userId: string, newEmail: string) => {
    const users = await getUsers();
    const conflict = users.find((u) => u.email.toLowerCase() === newEmail.toLowerCase() && u.id !== userId);
    if (conflict) return { success: false, error: "This email is already in use" };
    const updated = users.map((u) => u.id === userId ? { ...u, email: newEmail } : u);
    await saveUsers(updated);
    if (user && user.id === userId) {
      await persistUser({ ...user, email: newEmail });
    }
    return { success: true };
  }, [user, persistUser]);

  return (
    <AuthContext.Provider value={{ user, isLoading, login, signup, logout, updateUsername, updatePassword, resetPassword, loginWithSSO, requestEmailChange, applyEmailChange, sendVerificationEmail, markEmailVerified, sendPasswordResetEmail }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
