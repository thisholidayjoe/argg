import { Router, type IRouter } from "express";
import { Resend } from "resend";
import { logger } from "../lib/logger";
import crypto from "crypto";
import { loadUsers, saveUsers } from "../lib/userStore";

const router: IRouter = Router();
const resend = new Resend(process.env.RESEND_API_KEY);

type PendingChange = {
  userId: string;
  newEmail: string;
  appDomain: string;
  expiresAt: number;
};

const pendingChanges = new Map<string, PendingChange>();

function cleanExpired() {
  const now = Date.now();
  for (const [token, change] of pendingChanges.entries()) {
    if (change.expiresAt < now) pendingChanges.delete(token);
  }
}

router.post("/email-change/request", async (req, res): Promise<void> => {
  const { userId, currentEmail, newEmail, appDomain } = req.body;

  if (!userId || !currentEmail || !newEmail || !appDomain) {
    res.status(400).json({ error: "Missing required fields" });
    return;
  }

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(newEmail)) {
    res.status(400).json({ error: "Invalid email address" });
    return;
  }

  if (newEmail.toLowerCase() === currentEmail.toLowerCase()) {
    res.status(400).json({ error: "New email must differ from current email" });
    return;
  }

  cleanExpired();

  const token = crypto.randomBytes(32).toString("hex");
  const expiresAt = Date.now() + 30 * 60 * 1000;

  pendingChanges.set(token, { userId, newEmail, appDomain, expiresAt });

  const confirmUrl = `https://${appDomain}/confirm-email?token=${token}`;

  try {
    await resend.emails.send({
      from: "ARGG <noreply@argg.app>",
      to: newEmail,
      subject: "Confirm your new email address for ARGG",
      html: `
        <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; max-width: 480px; margin: 0 auto; padding: 40px 24px; background: #faf7f2;">
          <div style="text-align: center; margin-bottom: 32px;">
            <img src="https://${appDomain}/static/argg-logo-black.png" alt="ARGG" style="width: 180px; height: auto;" />
          </div>
          <div style="background: #ffffff; border-radius: 20px; padding: 32px; border: 1px solid #e8e0d0;">
            <h2 style="color: #1a1006; font-size: 20px; margin: 0 0 16px;">Confirm your new email</h2>
            <p style="color: #3a2e1a; font-size: 15px; line-height: 1.6; margin: 0 0 24px;">
              You requested to change your ARGG account email to this address. Click the button below to confirm the change. This link expires in <strong>30 minutes</strong>.
            </p>
            <div style="text-align: center; margin-bottom: 24px;">
              <a href="${confirmUrl}" style="display: inline-block; background: #8B6914; color: #faf7f2; text-decoration: none; padding: 14px 32px; border-radius: 14px; font-size: 16px; font-weight: 600;">Confirm Email Change</a>
            </div>
            <p style="color: #7a6a50; font-size: 13px; line-height: 1.5; margin: 0;">
              If you didn't request this, you can safely ignore this email. Your current email address will remain unchanged.
            </p>
          </div>
          <p style="text-align: center; color: #b0a080; font-size: 12px; margin-top: 24px;">
            &copy; ARGG. This email was sent to ${newEmail}.
          </p>
        </div>
      `,
    });

    req.log.info({ userId, newEmail }, "Email change confirmation sent");
    res.json({ success: true, message: "Confirmation email sent" });
  } catch (err) {
    req.log.error({ err }, "Failed to send email change confirmation");
    res.status(500).json({ error: "Failed to send confirmation email" });
  }
});

router.get("/email-change/confirm", async (req, res): Promise<void> => {
  const token = Array.isArray(req.query.token) ? req.query.token[0] : req.query.token;

  if (!token || typeof token !== "string") {
    res.status(400).send(confirmPage("Invalid link", "This confirmation link is missing a token.", false, undefined, undefined, undefined, ""));
    return;
  }

  cleanExpired();
  const pending = pendingChanges.get(token);

  if (!pending) {
    res.status(400).send(confirmPage("Link expired", "This confirmation link has expired or already been used. Please request a new email change from the app.", false, undefined, undefined, undefined, ""));
    return;
  }

  if (Date.now() > pending.expiresAt) {
    pendingChanges.delete(token);
    res.status(400).send(confirmPage("Link expired", "This confirmation link has expired. Please request a new email change from the app.", false, undefined, undefined, undefined, pending.appDomain));
    return;
  }

  pendingChanges.delete(token);

  const { userId, newEmail, appDomain } = pending;

  // Apply email change server-side
  try {
    const users = loadUsers();
    const conflict = users.find((u) => u.email.toLowerCase() === newEmail.toLowerCase() && u.id !== userId);
    if (!conflict) {
      const updated = users.map((u) => u.id === userId ? { ...u, email: newEmail } : u);
      saveUsers(updated);
    }
    req.log.info({ userId, newEmail }, "Email change confirmed and applied");
  } catch (err) {
    req.log.error({ err }, "Failed to apply email change");
  }

  const deepLink = `gratitude-app://confirm-email?userId=${encodeURIComponent(userId)}&newEmail=${encodeURIComponent(newEmail)}&confirmed=true`;

  res.send(confirmPage(
    "Email confirmed!",
    `Your email has been changed to <strong>${newEmail}</strong>. You can now return to the ARGG app.`,
    true,
    deepLink,
    userId,
    newEmail,
    appDomain,
  ));
});

router.post("/email-change/poll", async (req, res): Promise<void> => {
  const { pollToken } = req.body;
  if (!pollToken || typeof pollToken !== "string") {
    res.status(400).json({ error: "Missing pollToken" });
    return;
  }
  const pending = pendingChanges.get(pollToken);
  res.json({ confirmed: !pending });
});

function confirmPage(title: string, message: string, success: boolean, deepLink?: string, userId?: string, newEmail?: string, appDomain?: string): string {
  const icon = success ? "✓" : "✗";
  const color = success ? "#22c55e" : "#c0392b";
  const bgColor = success ? "#f0fdf4" : "#fff5f5";
  const borderColor = success ? "#86efac" : "#fca5a5";
  const logoHtml = appDomain
    ? `<img src="https://${appDomain}/static/argg-logo-black.png" alt="ARGG" class="logo" />`
    : `<div style="font-size:22px;letter-spacing:4px;color:#8B6914;font-weight:700;margin-bottom:28px;">ARGG</div>`;

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>ARGG — ${title}</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; background: #faf7f2; min-height: 100vh; display: flex; align-items: center; justify-content: center; padding: 24px; }
    .card { background: #fff; border-radius: 24px; padding: 40px 32px; max-width: 400px; width: 100%; text-align: center; border: 1px solid #e8e0d0; box-shadow: 0 4px 24px rgba(0,0,0,0.06); }
    .icon { width: 64px; height: 64px; border-radius: 50%; background: ${bgColor}; border: 2px solid ${borderColor}; display: flex; align-items: center; justify-content: center; margin: 0 auto 20px; font-size: 28px; color: ${color}; }
    .logo { width: 180px; height: auto; margin-bottom: 28px; }
    h1 { font-size: 22px; color: #1a1006; margin-bottom: 12px; }
    p { font-size: 15px; color: #3a2e1a; line-height: 1.6; margin-bottom: 24px; }
    .btn { display: inline-block; background: #8B6914; color: #faf7f2; text-decoration: none; padding: 14px 32px; border-radius: 14px; font-size: 16px; font-weight: 600; }
  </style>
</head>
<body>
  <div class="card">
    ${logoHtml}
    <div class="icon">${icon}</div>
    <h1>${title}</h1>
    <p>${message}</p>
    ${success && deepLink ? `<a href="${deepLink}" class="btn">Open ARGG App</a>` : ""}
    ${success && userId && newEmail ? `
    <script>
      if (window.location.protocol === 'https:') {
        setTimeout(() => {
          window.location.href = '${deepLink}';
        }, 1500);
      }
      if (window.opener) {
        window.opener.postMessage({ type: 'EMAIL_CONFIRMED', userId: '${userId}', newEmail: '${newEmail}' }, '*');
      }
    </script>` : ""}
  </div>
</body>
</html>`;
}

export default router;
