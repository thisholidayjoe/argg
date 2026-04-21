import { pool } from "./db.js";

export type StoredUser = {
  id: string;
  email: string;
  username: string;
  password: string;
  isAdmin: boolean;
  createdAt: string;
  consentEmail: boolean;
  consentSms: boolean;
  emailVerified: boolean;
  phone?: string;
  dateOfBirth?: string;
  aiConsentGiven?: boolean;
  hasSeenOnboarding?: boolean;
};

const ADMIN_EMAIL = "jfreeman@digitopia.agency";

export function isAdminEmail(email: string): boolean {
  return email.toLowerCase() === ADMIN_EMAIL;
}

export function safeUser(u: StoredUser) {
  const { password: _p, ...safe } = u;
  return safe;
}

function rowToUser(row: Record<string, unknown>): StoredUser {
  return {
    id: row.id as string,
    email: row.email as string,
    username: row.username as string,
    password: row.password as string,
    isAdmin: row.is_admin as boolean,
    createdAt: (row.created_at as Date).toISOString(),
    consentEmail: row.consent_email as boolean,
    consentSms: row.consent_sms as boolean,
    emailVerified: row.email_verified as boolean,
    phone: row.phone as string | undefined,
    dateOfBirth: row.date_of_birth ? (row.date_of_birth as Date).toISOString().split("T")[0] : undefined,
    aiConsentGiven: row.ai_consent_given as boolean | undefined,
    hasSeenOnboarding: (row.has_seen_onboarding as boolean) ?? false,
  };
}

export async function loadUsers(): Promise<StoredUser[]> {
  const res = await pool.query("SELECT * FROM users ORDER BY created_at ASC");
  return res.rows.map(rowToUser);
}

export async function getUserById(id: string): Promise<StoredUser | undefined> {
  const res = await pool.query("SELECT * FROM users WHERE id = $1", [id]);
  return res.rows.length ? rowToUser(res.rows[0]) : undefined;
}

export async function getUserByEmail(email: string): Promise<StoredUser | undefined> {
  const res = await pool.query("SELECT * FROM users WHERE LOWER(email) = LOWER($1)", [email]);
  return res.rows.length ? rowToUser(res.rows[0]) : undefined;
}

export async function getUserByUsername(username: string): Promise<StoredUser | undefined> {
  const res = await pool.query("SELECT * FROM users WHERE LOWER(username) = LOWER($1)", [username]);
  return res.rows.length ? rowToUser(res.rows[0]) : undefined;
}

export async function createUser(user: StoredUser): Promise<void> {
  await pool.query(
    `INSERT INTO users (id, email, username, password, is_admin, created_at, consent_email, consent_sms, email_verified, phone, date_of_birth)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
    [
      user.id,
      user.email,
      user.username,
      user.password,
      user.isAdmin,
      user.createdAt,
      user.consentEmail,
      user.consentSms,
      user.emailVerified,
      user.phone ?? null,
      user.dateOfBirth ?? null,
    ]
  );
}

export async function updateUser(id: string, fields: Partial<Omit<StoredUser, "id">>): Promise<void> {
  const sets: string[] = [];
  const values: unknown[] = [];
  let idx = 1;

  if (fields.email !== undefined) { sets.push(`email = $${idx++}`); values.push(fields.email); }
  if (fields.username !== undefined) { sets.push(`username = $${idx++}`); values.push(fields.username); }
  if (fields.password !== undefined) { sets.push(`password = $${idx++}`); values.push(fields.password); }
  if (fields.isAdmin !== undefined) { sets.push(`is_admin = $${idx++}`); values.push(fields.isAdmin); }
  if (fields.consentEmail !== undefined) { sets.push(`consent_email = $${idx++}`); values.push(fields.consentEmail); }
  if (fields.consentSms !== undefined) { sets.push(`consent_sms = $${idx++}`); values.push(fields.consentSms); }
  if (fields.emailVerified !== undefined) { sets.push(`email_verified = $${idx++}`); values.push(fields.emailVerified); }
  if (fields.phone !== undefined) { sets.push(`phone = $${idx++}`); values.push(fields.phone); }
  if (fields.hasSeenOnboarding !== undefined) { sets.push(`has_seen_onboarding = $${idx++}`); values.push(fields.hasSeenOnboarding); }

  if (sets.length === 0) return;
  values.push(id);
  await pool.query(`UPDATE users SET ${sets.join(", ")} WHERE id = $${idx}`, values);
}

export async function deleteUser(id: string): Promise<void> {
  await pool.query("DELETE FROM users WHERE id = $1", [id]);
}

export async function saveUsers(_users: StoredUser[]): Promise<void> {
}
