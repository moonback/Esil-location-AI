import { execSync } from "node:child_process";

/** Integration tests write real rows: start from, and leave behind, a freshly seeded local database. */
function resetLocalDatabase() {
  execSync("npx supabase db reset --local", { stdio: "ignore" });
}

export default function setup() {
  if (!/127\.0\.0\.1|localhost/.test(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "")) {
    throw new Error("Integration tests only run against the local Supabase stack.");
  }
  resetLocalDatabase();
  return resetLocalDatabase;
}
