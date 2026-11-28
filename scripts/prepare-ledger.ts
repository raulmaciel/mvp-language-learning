import { access } from "node:fs/promises";
import { CreateBucketCommand, HeadBucketCommand, S3Client } from "@aws-sdk/client-s3";

if (await access(".env.local").then(() => true, () => false)) process.loadEnvFile(".env.local");
if (process.env.DELETION_LEDGER_MODE !== "s3") {
  process.stdout.write("Deletion ledger disabled; nothing to prepare.\n");
  process.exit(0);
}
const endpoint = process.env.DELETION_LEDGER_ENDPOINT;
const bucket = process.env.DELETION_LEDGER_BUCKET;
if (process.env.NODE_ENV === "production" || !endpoint || !bucket || !["localhost", "127.0.0.1"].includes(new URL(endpoint).hostname)) throw new Error("This command prepares only a local test ledger");
const client = new S3Client({ region: process.env.DELETION_LEDGER_REGION ?? "us-east-1", endpoint, forcePathStyle: true });
try {
  for (let attempt = 0; attempt < 20; attempt++) {
    try {
      await client.send(new HeadBucketCommand({ Bucket: bucket }));
      process.stdout.write("Local deletion ledger is ready.\n");
      process.exit(0);
    } catch (error) {
      if ((error as { $metadata?: { httpStatusCode?: number } }).$metadata?.httpStatusCode === 404) {
        await client.send(new CreateBucketCommand({ Bucket: bucket }));
        process.stdout.write("Created local deletion ledger bucket.\n");
        process.exit(0);
      }
      if (attempt === 19) throw error;
      await new Promise((resolve) => setTimeout(resolve, 500));
    }
  }
} finally { client.destroy(); }
