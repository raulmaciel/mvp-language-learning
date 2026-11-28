import "@/shared/server-only";
import { createHmac } from "node:crypto";
import { GetObjectCommand, ListObjectsV2Command, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { serverConfig, type ServerConfig } from "@/shared/config";

export type DeletionScope = "account" | "session" | "material" | "item" | "writing";
export type DeletionMarker = { scope: DeletionScope; accountHash: string; resourceHash?: string; recordedAt: string };
export interface LedgerStore {
  put(key: string, body: string): Promise<void>;
  list(prefix: string): Promise<string[]>;
  get(key: string): Promise<string>;
}

export class S3LedgerStore implements LedgerStore {
  private readonly client: S3Client;
  private readonly bucket: string;
  private readonly localEndpoint: boolean;
  constructor(config: ServerConfig) {
    if (config.DELETION_LEDGER_MODE !== "s3" || !config.DELETION_LEDGER_BUCKET || !config.DELETION_LEDGER_REGION) throw new Error("External deletion ledger unavailable");
    this.bucket = config.DELETION_LEDGER_BUCKET;
    this.localEndpoint = Boolean(config.DELETION_LEDGER_ENDPOINT?.startsWith("http://"));
    this.client = new S3Client({ region: config.DELETION_LEDGER_REGION, endpoint: config.DELETION_LEDGER_ENDPOINT, forcePathStyle: Boolean(config.DELETION_LEDGER_ENDPOINT) });
  }
  async put(key: string, body: string): Promise<void> {
    await this.client.send(new PutObjectCommand({ Bucket: this.bucket, Key: key, Body: body, ContentType: "application/json", ...(!this.localEndpoint ? { ServerSideEncryption: "AES256" as const } : {}), IfNoneMatch: "*" })).catch((error: unknown) => {
      if ((error as { $metadata?: { httpStatusCode?: number } }).$metadata?.httpStatusCode !== 412) throw error;
    });
  }
  async list(prefix: string): Promise<string[]> {
    const result: string[] = [];
    let token: string | undefined;
    do {
      const page = await this.client.send(new ListObjectsV2Command({ Bucket: this.bucket, Prefix: prefix, ContinuationToken: token }));
      result.push(...(page.Contents ?? []).flatMap((item) => item.Key ? [item.Key] : []));
      token = page.NextContinuationToken;
    } while (token);
    return result;
  }
  async get(key: string): Promise<string> {
    const response = await this.client.send(new GetObjectCommand({ Bucket: this.bucket, Key: key }));
    if (!response.Body) throw new Error("Deletion marker unavailable");
    return response.Body.transformToString();
  }
}

export class DeletionLedger {
  constructor(private readonly store: LedgerStore, private readonly hmacKey: string) {
    if (hmacKey.length < 32) throw new Error("Invalid deletion ledger key");
  }
  private hash(value: string): string { return createHmac("sha256", this.hmacKey).update(value).digest("hex"); }
  matches(marker: DeletionMarker, accountId: string, resourceId?: string): boolean {
    return marker.accountHash === this.hash(accountId) && (marker.scope === "account" ? !marker.resourceHash : !resourceId || marker.resourceHash === this.hash(resourceId));
  }
  private key(scope: DeletionScope, accountId: string, resourceId?: string): string {
    return `deletions/pending/${scope}/${this.hash(accountId)}/${this.hash(resourceId ?? accountId)}.json`;
  }
  async record(scope: DeletionScope, accountId: string, resourceId?: string): Promise<string> {
    if (scope !== "account" && !resourceId) throw new Error("Resource ID required");
    const key = this.key(scope, accountId, resourceId);
    const marker: DeletionMarker = { scope, accountHash: this.hash(accountId), ...(resourceId ? { resourceHash: this.hash(resourceId) } : {}), recordedAt: new Date().toISOString() };
    await this.store.put(key, JSON.stringify(marker));
    return key;
  }
  async complete(key: string): Promise<void> {
    if (!key.startsWith("deletions/pending/")) throw new Error("Invalid marker key");
    await this.store.put(key.replace("/pending/", "/complete/"), JSON.stringify({ completedAt: new Date().toISOString() }));
  }
  async pending(): Promise<Array<{ key: string; marker: DeletionMarker }>> {
    const [all, completed] = await Promise.all([this.store.list("deletions/pending/"), this.store.list("deletions/complete/")]);
    const completedSet = new Set(completed.map((key) => key.replace("/complete/", "/pending/")));
    return Promise.all(all.filter((key) => !completedSet.has(key)).map((key) => this.readMarker(key)));
  }
  async allMarkers(): Promise<Array<{ key: string; marker: DeletionMarker }>> {
    return Promise.all((await this.store.list("deletions/pending/")).map((key) => this.readMarker(key)));
  }
  private async readMarker(key: string): Promise<{ key: string; marker: DeletionMarker }> {
    const marker = JSON.parse(await this.store.get(key)) as DeletionMarker;
    const hash = /^[a-f0-9]{64}$/;
    if (!["account", "session", "material", "item", "writing"].includes(marker.scope) || !hash.test(marker.accountHash) || (marker.scope !== "account" && !hash.test(marker.resourceHash ?? "")) || (marker.scope === "account" && marker.resourceHash) || !Number.isFinite(Date.parse(marker.recordedAt)) || key !== `deletions/pending/${marker.scope}/${marker.accountHash}/${marker.resourceHash ?? marker.accountHash}.json`) throw new Error("Invalid deletion marker");
    return { key, marker };
  }
}

export function deletionLedger(): DeletionLedger {
  const config = serverConfig();
  return new DeletionLedger(new S3LedgerStore(config), config.DELETION_LEDGER_HMAC_KEY);
}
