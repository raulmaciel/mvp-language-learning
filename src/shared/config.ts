import "@/shared/server-only";
import { z } from "zod";

const httpsUrl = z.string().url().refine((value) => new URL(value).protocol === "https:");
const optionalPrice = z.preprocess((value) => value === "" ? undefined : value, z.coerce.number().positive().optional());
const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  DATABASE_URL: z.string().startsWith("postgresql://"),
  BETTER_AUTH_URL: z.string().url(),
  BETTER_AUTH_SECRET: z.string().min(32),
  TRUSTED_ORIGINS: z.string().min(1),
  SMTP_HOST: z.string().min(1),
  SMTP_PORT: z.coerce.number().int().min(1).max(65535).default(1025),
  EMAIL_FROM: z.email(),
  AI_MODE: z.enum(["disabled", "enabled"]).default("disabled"),
  AI_API_KEY: z.string().optional(),
  AI_MODEL: z.string().optional(),
  AI_INPUT_USD_PER_MILLION: optionalPrice,
  AI_OUTPUT_USD_PER_MILLION: optionalPrice,
  AI_DAILY_LIMIT: z.coerce.number().int().min(1).max(100).default(10),
  AI_MONTHLY_BUDGET_MICRO_USD: z.coerce.number().int().min(1).default(25_000_000),
  DELETION_LEDGER_MODE: z.enum(["disabled", "s3"]).default("disabled"),
  DELETION_LEDGER_BUCKET: z.string().optional(),
  DELETION_LEDGER_REGION: z.string().optional(),
  DELETION_LEDGER_ENDPOINT: z.string().optional(),
  DELETION_LEDGER_HMAC_KEY: z.string().min(32),
}).superRefine((value, context) => {
  const origins = value.TRUSTED_ORIGINS.split(",").map((item) => item.trim());
  for (const origin of origins) {
    try {
      const url = new URL(origin);
      const local = value.NODE_ENV !== "production" && ["localhost", "127.0.0.1"].includes(url.hostname);
      if (url.origin !== origin || url.username || url.password || (url.protocol !== "https:" && !(local && url.protocol === "http:"))) throw Error();
    } catch { context.addIssue({ code: "custom", path: ["TRUSTED_ORIGINS"], message: "Invalid trusted origin" }); }
  }
  if (value.NODE_ENV === "production") {
    for (const [field, url] of [["BETTER_AUTH_URL", value.BETTER_AUTH_URL], ["DATABASE_URL", value.DATABASE_URL]] as const) {
      if (field === "BETTER_AUTH_URL" && !httpsUrl.safeParse(url).success) context.addIssue({ code: "custom", path: [field], message: "HTTPS required" });
      if (field === "DATABASE_URL" && !new URL(url).searchParams.get("sslmode")) context.addIssue({ code: "custom", path: [field], message: "TLS mode required" });
    }
    if (value.DELETION_LEDGER_MODE !== "s3") context.addIssue({ code: "custom", path: ["DELETION_LEDGER_MODE"], message: "External ledger required" });
  }
  if (value.DELETION_LEDGER_MODE === "s3" && (!value.DELETION_LEDGER_BUCKET || !value.DELETION_LEDGER_REGION)) context.addIssue({ code: "custom", path: ["DELETION_LEDGER_BUCKET"], message: "Bucket and region required" });
  if (value.AI_MODE === "enabled" && (!value.AI_API_KEY || !value.AI_MODEL || !value.AI_INPUT_USD_PER_MILLION || !value.AI_OUTPUT_USD_PER_MILLION)) context.addIssue({ code: "custom", path: ["AI_API_KEY"], message: "AI provider and verified pricing required" });
  if (value.DELETION_LEDGER_ENDPOINT) {
    try {
      const endpoint = new URL(value.DELETION_LEDGER_ENDPOINT);
      const local = value.NODE_ENV !== "production" && endpoint.protocol === "http:" && ["localhost", "127.0.0.1"].includes(endpoint.hostname);
      if (!httpsUrl.safeParse(value.DELETION_LEDGER_ENDPOINT).success && !local) throw new Error();
    } catch { context.addIssue({ code: "custom", path: ["DELETION_LEDGER_ENDPOINT"], message: "HTTPS or local development endpoint required" }); }
  }
});

export type ServerConfig = z.infer<typeof schema> & { trustedOrigins: string[] };

export function parseServerConfig(input: NodeJS.ProcessEnv): ServerConfig {
  const result = schema.safeParse(input);
  if (!result.success) throw new Error(`Invalid server configuration: ${result.error.issues.map((issue) => issue.path.join(".")).join(", ")}`);
  return { ...result.data, trustedOrigins: result.data.TRUSTED_ORIGINS.split(",").map((item) => item.trim()) };
}

let cached: ServerConfig | undefined;
export function serverConfig(): ServerConfig { return cached ??= parseServerConfig(process.env); }
