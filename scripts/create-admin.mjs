// Creates (or promotes) an administrator account.
// Usage: npm run admin:create -- <email> [password]
//   - existing account: only promoted to admin (password ignored)
//   - new account: created with the given password (12+ characters), email marked as confirmed
// Reads NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY from .env.local or the environment.
import { config } from "dotenv";
import { createClient } from "@supabase/supabase-js";

config({ path: ".env.local", quiet: true });

const [email, password] = process.argv.slice(2);
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const secret = process.env.SUPABASE_SECRET_KEY;

if (!email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
  console.error("Usage: npm run admin:create -- <email> [password]");
  process.exit(1);
}
if (!url || !secret) {
  console.error("NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY are required.");
  process.exit(1);
}

const db = createClient(url, secret, { auth: { persistSession: false, autoRefreshToken: false } });
const normalized = email.trim().toLowerCase();

const { data: existing } = await db.from("profiles").select("id").eq("email", normalized).maybeSingle();
let userId = existing?.id;

if (!userId) {
  if (!password || password.length < 12) {
    console.error("New account: provide a password of at least 12 characters.");
    process.exit(1);
  }
  const { data, error } = await db.auth.admin.createUser({ email: normalized, password, email_confirm: true });
  if (error) {
    console.error(`Account creation failed: ${error.message}`);
    process.exit(1);
  }
  userId = data.user.id;
}

const { error } = await db.from("profiles").update({ role: "admin" }).eq("id", userId);
if (error) {
  console.error(`Promotion failed: ${error.message}`);
  process.exit(1);
}
console.log(`${normalized} is now an administrator.`);
