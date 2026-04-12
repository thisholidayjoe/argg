import { Router, type IRouter } from "express";
import { Resend } from "resend";
import crypto from "crypto";
import { loadUsers, saveUsers } from "../lib/userStore";

const router: IRouter = Router();
const resend = new Resend(process.env.RESEND_API_KEY);

type PendingVerification = {
  userId: string;
  email: string;
  appDomain: string;
  expiresAt: number;
};

const pendingVerifications = new Map<string, PendingVerification>();

function cleanExpired() {
  const now = Date.now();
  for (const [token, v] of pendingVerifications.entries()) {
    if (v.expiresAt < now) pendingVerifications.delete(token);
  }
}

router.post("/verify-email/request", async (req, res): Promise<void> => {
  const { userId, email, appDomain } = req.body;

  if (!userId || !email || !appDomain) {
    res.status(400).json({ error: "Missing required fields" });
    return;
  }

  cleanExpired();

  const token = crypto.randomBytes(32).toString("hex");
  const expiresAt = Date.now() + 24 * 60 * 60 * 1000;

  pendingVerifications.set(token, { userId, email, appDomain, expiresAt });

  const confirmUrl = `https://${appDomain}/api/verify-email/confirm?token=${token}`;

  try {
    await resend.emails.send({
      from: "ARGG <noreply@argg.app>",
      to: email,
      subject: "Verify your ARGG account",
      html: `
        <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; max-width: 480px; margin: 0 auto; padding: 40px 24px; background: #faf7f2;">
          <div style="text-align: center; margin-bottom: 32px;">
            <img src="https://${appDomain}/static/argg-logo-black.png" alt="ARGG" style="width: 180px; height: auto;" />
          </div>
          <div style="background: #ffffff; border-radius: 20px; padding: 32px; border: 1px solid #e8e0d0;">
            <h2 style="color: #1a1006; font-size: 20px; margin: 0 0 16px;">Confirm your email address</h2>
            <p style="color: #3a2e1a; font-size: 15px; line-height: 1.6; margin: 0 0 24px;">
              Welcome to ARGG. Click the button below to verify your email address and activate your account. This link expires in <strong>24 hours</strong>.
            </p>
            <div style="text-align: center; margin-bottom: 24px;">
              <a href="${confirmUrl}" style="display: inline-block; background: #8B6914; color: #faf7f2; text-decoration: none; padding: 14px 32px; border-radius: 14px; font-size: 16px; font-weight: 600;">Verify My Email</a>
            </div>
            <p style="color: #7a6a50; font-size: 13px; line-height: 1.5; margin: 0;">
              If you didn't create an ARGG account, you can safely ignore this email.
            </p>
          </div>
          <p style="text-align: center; color: #b0a080; font-size: 12px; margin-top: 24px;">
            &copy; ARGG. This email was sent to ${email}.
          </p>
        </div>
      `,
    });

    req.log.info({ userId, email }, "Verification email sent");
    res.json({ success: true });
  } catch (err) {
    req.log.error({ err }, "Failed to send verification email");
    res.status(500).json({ error: "Failed to send verification email" });
  }
});

router.get("/verify-email/confirm", async (req, res): Promise<void> => {
  const token = Array.isArray(req.query.token) ? req.query.token[0] : req.query.token;

  if (!token || typeof token !== "string") {
    res.status(400).send(verifyPage("Invalid link", "This verification link is missing a token.", false, undefined, undefined, ""));
    return;
  }

  cleanExpired();
  const pending = pendingVerifications.get(token);

  if (!pending) {
    res.status(400).send(verifyPage("Link expired", "This verification link has expired or already been used. Please sign up again or request a new link from the app.", false, undefined, undefined, ""));
    return;
  }

  if (Date.now() > pending.expiresAt) {
    pendingVerifications.delete(token);
    res.status(400).send(verifyPage("Link expired", "This verification link has expired. Please request a new one from the app.", false, undefined, undefined, pending.appDomain));
    return;
  }

  pendingVerifications.delete(token);

  const { userId, appDomain } = pending;

  // Mark user verified server-side
  try {
    const users = loadUsers();
    const updated = users.map((u) => u.id === userId ? { ...u, emailVerified: true } : u);
    saveUsers(updated);
    req.log.info({ userId }, "Email verified via link");
  } catch (err) {
    req.log.error({ err }, "Failed to mark user verified");
  }

  const deepLink = `gratitude-app://verify-email?userId=${encodeURIComponent(userId)}`;
  const webUrl = `https://${appDomain}/verify-email?userId=${encodeURIComponent(userId)}`;

  res.send(verifyPage(
    "Email verified!",
    "Your email address has been confirmed. Tap the button below to open the ARGG app and start your gratitude practice.",
    true,
    deepLink,
    webUrl,
    appDomain,
  ));
});

router.get("/verify-email/check", (req, res): void => {
  const userId = typeof req.query.userId === "string" ? req.query.userId : null;
  if (!userId) {
    res.status(400).json({ error: "Missing userId" });
    return;
  }
  const users = loadUsers();
  const found = users.find((u) => u.id === userId);
  res.json({ verified: found?.emailVerified === true });
});

function verifyPage(title: string, message: string, success: boolean, deepLink?: string, webUrl?: string, appDomain?: string): string {
  const icon = success ? "&#10003;" : "&#10007;";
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
  <title>ARGG &mdash; ${title}</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; background: #faf7f2; min-height: 100vh; display: flex; align-items: center; justify-content: center; padding: 24px; }
    .card { background: #fff; border-radius: 24px; padding: 40px 32px; max-width: 400px; width: 100%; text-align: center; border: 1px solid #e8e0d0; box-shadow: 0 4px 24px rgba(0,0,0,0.06); }
    .icon { width: 64px; height: 64px; border-radius: 50%; background: ${bgColor}; border: 2px solid ${borderColor}; display: flex; align-items: center; justify-content: center; margin: 0 auto 20px; font-size: 28px; color: ${color}; }
    .logo { width: 180px; height: auto; margin-bottom: 28px; }
    h1 { font-size: 22px; color: #1a1006; margin-bottom: 12px; }
    p { font-size: 15px; color: #3a2e1a; line-height: 1.6; margin-bottom: 24px; }
    .btn { display: inline-block; background: #8B6914; color: #faf7f2; text-decoration: none; padding: 14px 32px; border-radius: 14px; font-size: 16px; font-weight: 600; cursor: pointer; }
  </style>
</head>
<body>
  <div class="card">
    ${logoHtml}
    <div class="icon">${icon}</div>
    <h1>${title}</h1>
    <p>${message}</p>
    ${success && webUrl ? `<a href="${webUrl}" class="btn">Open ARGG App</a>` : ""}
    ${success && deepLink && webUrl ? `
    <script>
      (function() {
        var deepLink = '${deepLink}';
        var webUrl = '${webUrl}';
        var tryDeep = function() {
          var start = Date.now();
          window.location.href = deepLink;
          setTimeout(function() {
            if (Date.now() - start < 1500) {
              window.location.href = webUrl;
            }
          }, 1000);
        };
        setTimeout(tryDeep, 300);
      })();
    </script>` : ""}
  </div>
</body>
</html>`;
}

export default router;
