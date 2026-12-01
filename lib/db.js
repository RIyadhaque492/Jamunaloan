import { neon } from "@neondatabase/serverless";

let _sql;
export function sql() {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is not set");
  return (_sql ??= neon(process.env.DATABASE_URL));
}
