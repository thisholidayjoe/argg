import { Router, type IRouter } from "express";
import { loadUsers, saveUsers, isAdminEmail, safeUser, type StoredUser } from "../lib/userStore";

const router: IRouter = Router();

router.post("/auth/signup", (req, res): void => {
  const { email, username, password, consentEmail, consentSms, _skipVerification } = req.body;

  if (!email || !username || !password) {
    res.status(400).json({ success: false, error: "Missing required fields" });
    return;
  }

  const users = loadUsers();

  if (users.find((u) => u.email.toLowerCase() === email.toLowerCase())) {
    res.status(400).json({ success: false, error: "An account with this email already exists" });
    return;
  }
  if (users.find((u) => u.username.toLowerCase() === username.toLowerCase())) {
    res.status(400).json({ success: false, error: "This username is already taken" });
    return;
  }

  const verified = _skipVerification === true;
  const newUser: StoredUser = {
    id: Date.now().toString() + Math.random().toString(36).substr(2, 9),
    email,
    username,
    password,
    isAdmin: isAdminEmail(email),
    createdAt: new Date().toISOString(),
    consentEmail: !!consentEmail,
    consentSms: !!consentSms,
    emailVerified: verified,
  };

  saveUsers([...users, newUser]);
  req.log.info({ email, userId: newUser.id }, "User signed up");
  res.json({ success: true, userId: newUser.id, user: verified ? safeUser(newUser) : undefined });
});

router.post("/auth/login", (req, res): void => {
  const { email, password } = req.body;

  if (!email || !password) {
    res.status(400).json({ success: false, error: "Missing credentials" });
    return;
  }

  const users = loadUsers();
  const identifier = email.toLowerCase().trim();
  const found = users.find(
    (u) =>
      (u.email.toLowerCase() === identifier || u.username.toLowerCase() === identifier) &&
      u.password === password
  );

  if (!found) {
    res.json({ success: false, error: "Invalid email, username, or password" });
    return;
  }

  if (!found.emailVerified) {
    res.json({
      success: false,
      pendingVerification: true,
      unverifiedEmail: found.email,
      unverifiedUserId: found.id,
      error: "Please verify your email address before logging in.",
    });
    return;
  }

  req.log.info({ userId: found.id }, "User logged in");
  res.json({ success: true, user: safeUser(found) });
});

router.get("/auth/user/:userId", (req, res): void => {
  const users = loadUsers();
  const found = users.find((u) => u.id === req.params.userId);
  if (!found) {
    res.status(404).json({ error: "User not found" });
    return;
  }
  res.json({ user: safeUser(found) });
});

router.post("/auth/update-username", (req, res): void => {
  const { userId, username } = req.body;

  if (!userId || !username) {
    res.status(400).json({ success: false, error: "Missing required fields" });
    return;
  }

  const users = loadUsers();
  if (users.find((u) => u.username.toLowerCase() === username.toLowerCase() && u.id !== userId)) {
    res.json({ success: false, error: "Username already taken" });
    return;
  }

  const updated = users.map((u) => (u.id === userId ? { ...u, username } : u));
  saveUsers(updated);
  const updatedUser = updated.find((u) => u.id === userId)!;
  res.json({ success: true, user: safeUser(updatedUser) });
});

router.post("/auth/update-password", (req, res): void => {
  const { userId, currentPassword, newPassword } = req.body;

  if (!userId || !currentPassword || !newPassword) {
    res.status(400).json({ success: false, error: "Missing required fields" });
    return;
  }

  const users = loadUsers();
  const found = users.find((u) => u.id === userId);

  if (!found || found.password !== currentPassword) {
    res.json({ success: false, error: "Current password is incorrect" });
    return;
  }

  const updated = users.map((u) => (u.id === userId ? { ...u, password: newPassword } : u));
  saveUsers(updated);
  res.json({ success: true });
});

router.post("/auth/reset-password", (req, res): void => {
  const { email, newPassword } = req.body;

  if (!email || !newPassword) {
    res.status(400).json({ success: false, error: "Missing required fields" });
    return;
  }

  const users = loadUsers();
  const found = users.find((u) => u.email.toLowerCase() === email.trim().toLowerCase());

  if (!found) {
    res.json({ success: false, error: "No account found with that email address." });
    return;
  }
  if (found.password.startsWith("__sso_")) {
    res.json({ success: false, error: "This account uses Google or Apple sign-in and does not have a password." });
    return;
  }

  const updated = users.map((u) => (u.id === found.id ? { ...u, password: newPassword } : u));
  saveUsers(updated);
  res.json({ success: true });
});

router.post("/auth/mark-verified", (req, res): void => {
  const { userId } = req.body;

  if (!userId) {
    res.status(400).json({ success: false, error: "Missing userId" });
    return;
  }

  const users = loadUsers();
  const found = users.find((u) => u.id === userId);

  if (!found) {
    res.status(404).json({ success: false, error: "User not found" });
    return;
  }

  const updated = users.map((u) => (u.id === userId ? { ...u, emailVerified: true } : u));
  saveUsers(updated);
  const updatedUser = updated.find((u) => u.id === userId)!;
  req.log.info({ userId }, "User email marked verified");
  res.json({ success: true, user: safeUser(updatedUser) });
});

router.post("/auth/apply-email-change", (req, res): void => {
  const { userId, newEmail } = req.body;

  if (!userId || !newEmail) {
    res.status(400).json({ success: false, error: "Missing required fields" });
    return;
  }

  const users = loadUsers();
  if (users.find((u) => u.email.toLowerCase() === newEmail.toLowerCase() && u.id !== userId)) {
    res.json({ success: false, error: "This email is already in use" });
    return;
  }

  const updated = users.map((u) => (u.id === userId ? { ...u, email: newEmail } : u));
  saveUsers(updated);
  const updatedUser = updated.find((u) => u.id === userId)!;
  res.json({ success: true, user: safeUser(updatedUser) });
});

export default router;
