import "@/shared/server-only";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "@better-auth/drizzle-adapter";
import { db } from "@/db/client";
import * as schema from "@/db/schema/auth";
import { serverConfig } from "@/shared/config";
import { consumeLimit } from "@/shared/abuse-protection";
import { sendAccountEmail } from "@/modules/auth/email";

const config = serverConfig();
const authAttemptLimit = config.NODE_ENV === "production" ? 5 : 20;

export const auth = betterAuth({
  baseURL: config.BETTER_AUTH_URL,
  secret: config.BETTER_AUTH_SECRET,
  trustedOrigins: config.trustedOrigins,
  database: drizzleAdapter(db, { provider: "pg", schema: {
    auth_user: schema.user,
    auth_session: schema.session,
    auth_account: schema.account,
    auth_verification: schema.verification,
  }, transaction: true }),
  user: { modelName: "auth_user", additionalFields: {
    role: { type: ["learner", "catalog_admin"], required: false, defaultValue: "learner", input: false },
  } },
  session: { modelName: "auth_session", expiresIn: 60 * 60 * 24 * 7, updateAge: 60 * 60 * 24 },
  account: { modelName: "auth_account" },
  verification: { modelName: "auth_verification" },
  emailAndPassword: {
    enabled: true,
    requireEmailVerification: true,
    revokeSessionsOnPasswordReset: true,
    sendResetPassword: async ({ user, url }) => { await sendAccountEmail(user.email, "Redefinir senha", url); },
  },
  emailVerification: {
    sendOnSignUp: true,
    sendVerificationEmail: async ({ user, url }) => { await sendAccountEmail(user.email, "Verificar email", url); },
  },
  rateLimit: {
    enabled: true,
    window: 60,
    max: 60,
    customRules: {
      "/sign-in/email": { window: 60, max: authAttemptLimit },
      "/sign-up/email": { window: 60, max: authAttemptLimit },
      "/request-password-reset": { window: 3600, max: 5 },
    },
    customStorage: {
      consume: async (key, rule) => consumeLimit(key, { bucket: "auth", max: rule.max, windowSeconds: rule.window }),
    },
  },
});
