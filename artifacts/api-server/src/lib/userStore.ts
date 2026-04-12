import fs from "fs";
import path from "path";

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
};

const DATA_DIR = path.resolve(process.cwd(), "data");
const USERS_FILE = path.join(DATA_DIR, "users.json");
const ADMIN_EMAIL = "jfreeman@digitopia.agency";

function ensureDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

export function loadUsers(): StoredUser[] {
  ensureDir();
  try {
    const raw = fs.readFileSync(USERS_FILE, "utf-8");
    return JSON.parse(raw);
  } catch {
    return [];
  }
}

export function saveUsers(users: StoredUser[]) {
  ensureDir();
  fs.writeFileSync(USERS_FILE, JSON.stringify(users, null, 2), "utf-8");
}

export function isAdminEmail(email: string): boolean {
  return email.toLowerCase() === ADMIN_EMAIL;
}

export function safeUser(u: StoredUser) {
  const { password: _p, ...safe } = u;
  return safe;
}
