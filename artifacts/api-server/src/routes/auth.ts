import { Router, type IRouter } from "express";
import {
  getUserByEmail,
  getUserByUsername,
  getUserById,
  createUser,
  updateUser,
  isAdminEmail,
  safeUser,
  loadUsers,
  type StoredUser,
} from "../lib/userStore.js";

const router: IRouter = Router();

router.post("/auth/signup", async (req, res): Promise<void> => {
  const { email, username, password, consentEmail, consentSms, _skipVerification, dateOfBirth } = req.body;

  if (!email || !username || !password) {
    res.status(400).json({ success: false, error: "Missing required fields" });
    return;
  }

  if (!dateOfBirth) {
    res.status(400).json({ success: false, error: "Date of birth is required" });
    return;
  }

  const dob = new Date(dateOfBirth);
  if (isNaN(dob.getTime())) {
    res.status(400).json({ success: false, error: "Invalid date of birth" });
    return;
  }
  const today = new Date();
  let age = today.getFullYear() - dob.getFullYear();
  const m = today.getMonth() - dob.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < dob.getDate())) age--;
  if (age < 13) {
    res.status(400).json({ success: false, error: "You must be at least 13 years old to create an account." });
    return;
  }

  if (await getUserByEmail(email)) {
    res.status(400).json({ success: false, error: "An account with this email already exists" });
    return;
  }
  if (await getUserByUsername(username)) {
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
    dateOfBirth: dob.toISOString().split("T")[0],
  };

  await createUser(newUser);
  req.log.info({ email, userId: newUser.id }, "User signed up");
  res.json({ success: true, userId: newUser.id, user: verified ? safeUser(newUser) : undefined });
});

router.post("/auth/login", async (req, res): Promise<void> => {
  const { email, password } = req.body;

  if (!email || !password) {
    res.status(400).json({ success: false, error: "Missing credentials" });
    return;
  }

  const identifier = email.toLowerCase().trim();
  const byEmail = await getUserByEmail(identifier);
  const byUsername = await getUserByUsername(identifier);
  const found = byEmail ?? byUsername;

  if (!found || found.password !== password) {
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

router.post("/auth/complete-onboarding", async (req, res): Promise<void> => {
  const { userId } = req.body;
  if (!userId) { res.status(400).json({ success: false, error: "Missing userId" }); return; }
  await updateUser(userId, { hasSeenOnboarding: true });
  const updated = await getUserById(userId);
  res.json({ success: true, user: safeUser(updated!) });
});

router.get("/auth/user/:userId", async (req, res): Promise<void> => {
  const found = await getUserById(req.params.userId);
  if (!found) {
    res.status(404).json({ error: "User not found" });
    return;
  }
  res.json({ user: safeUser(found) });
});

router.post("/auth/update-username", async (req, res): Promise<void> => {
  const { userId, username } = req.body;

  if (!userId || !username) {
    res.status(400).json({ success: false, error: "Missing required fields" });
    return;
  }

  const existing = await getUserByUsername(username);
  if (existing && existing.id !== userId) {
    res.json({ success: false, error: "Username already taken" });
    return;
  }

  await updateUser(userId, { username });
  const updatedUser = await getUserById(userId);
  res.json({ success: true, user: safeUser(updatedUser!) });
});

router.post("/auth/update-password", async (req, res): Promise<void> => {
  const { userId, currentPassword, newPassword } = req.body;

  if (!userId || !currentPassword || !newPassword) {
    res.status(400).json({ success: false, error: "Missing required fields" });
    return;
  }

  const found = await getUserById(userId);
  if (!found || found.password !== currentPassword) {
    res.json({ success: false, error: "Current password is incorrect" });
    return;
  }

  await updateUser(userId, { password: newPassword });
  res.json({ success: true });
});

router.post("/auth/reset-password", async (req, res): Promise<void> => {
  const { email, newPassword } = req.body;

  if (!email || !newPassword) {
    res.status(400).json({ success: false, error: "Missing required fields" });
    return;
  }

  const found = await getUserByEmail(email.trim());
  if (!found) {
    res.json({ success: false, error: "No account found with that email address." });
    return;
  }
  if (found.password.startsWith("__sso_")) {
    res.json({ success: false, error: "This account uses Google or Apple sign-in and does not have a password." });
    return;
  }

  await updateUser(found.id, { password: newPassword });
  res.json({ success: true });
});

router.post("/auth/mark-verified", async (req, res): Promise<void> => {
  const { userId } = req.body;

  if (!userId) {
    res.status(400).json({ success: false, error: "Missing userId" });
    return;
  }

  const found = await getUserById(userId);
  if (!found) {
    res.status(404).json({ success: false, error: "User not found" });
    return;
  }

  await updateUser(userId, { emailVerified: true });
  const updatedUser = await getUserById(userId);
  req.log.info({ userId }, "User email marked verified");
  res.json({ success: true, user: safeUser(updatedUser!) });
});

router.post("/auth/apply-email-change", async (req, res): Promise<void> => {
  const { userId, newEmail } = req.body;

  if (!userId || !newEmail) {
    res.status(400).json({ success: false, error: "Missing required fields" });
    return;
  }

  const existing = await getUserByEmail(newEmail);
  if (existing && existing.id !== userId) {
    res.json({ success: false, error: "This email is already in use" });
    return;
  }

  await updateUser(userId, { email: newEmail });
  const updatedUser = await getUserById(userId);
  res.json({ success: true, user: safeUser(updatedUser!) });
});

router.get("/auth/users", async (_req, res): Promise<void> => {
  const users = await loadUsers();
  res.json({ users: users.map(safeUser) });
});

export default router;
