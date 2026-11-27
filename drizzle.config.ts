import { defineConfig } from "drizzle-kit";

// Schema generation is review-only. Deploys apply checked-in SQL through db:migrate.
export default defineConfig({
  dialect: "postgresql",
  schema: "./src/db/schema/auth.ts",
  out: "./src/db/generated",
  dbCredentials: { url: process.env.DATABASE_MIGRATOR_URL ?? "postgresql://invalid:invalid@localhost/invalid" },
});
