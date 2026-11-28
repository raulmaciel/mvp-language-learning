import "@/shared/server-only";
import { and, eq, lt } from "drizzle-orm";
import { db } from "@/db/client";
import { user, session, verification } from "@/db/schema/auth";
import { aiRequestAudit, aiRequestResult } from "@/db/schema/ai";
import { privacyGrant } from "@/db/schema/privacy";
import { learnerMaterial, studyItem } from "@/db/schema/learner-content";
import { studySession } from "@/db/schema/study";
import { writingDocument } from "@/db/schema/practice";
import { eraseAccountActiveData } from "@/modules/privacy/account-deletion";
import { deletionLedger, type DeletionLedger, type DeletionScope } from "@/modules/privacy/deletion-ledger";

// The proposed 30-day AI metadata window must be approved before production scheduling.
export async function purgeExpiredMetadata(now = new Date()) {
  const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60_000);
  const oneDayAgo = new Date(now.getTime() - 24 * 60 * 60_000);
  const [results, audits, grants, sessions, verifications] = await Promise.all([
    db.delete(aiRequestResult).where(lt(aiRequestResult.expiresAt, now)).returning({ id: aiRequestResult.auditId }),
    db.delete(aiRequestAudit).where(lt(aiRequestAudit.createdAt, thirtyDaysAgo)).returning({ id: aiRequestAudit.id }),
    db.delete(privacyGrant).where(lt(privacyGrant.expiresAt, now)).returning({ id: privacyGrant.tokenHash }),
    db.delete(session).where(lt(session.expiresAt, now)).returning({ id: session.id }),
    db.delete(verification).where(lt(verification.expiresAt, now)).returning({ id: verification.id }),
  ]);
  // abuse_limit carries only keyed hashes; the separate short window is pruned by SQL.
  const { pool } = await import("@/db/client");
  const abuse = await pool.query("DELETE FROM abuse_limit WHERE window_start < $1", [oneDayAgo]);
  return { results: results.length, audits: audits.length, grants: grants.length, sessions: sessions.length, verifications: verifications.length, abuse: abuse.rowCount ?? 0 };
}

const resources = { session: studySession, material: learnerMaterial, item: studyItem, writing: writingDocument } as const;

export async function replayDeletionMarkers(ledger: DeletionLedger = deletionLedger(), expectedMarkers?: number) {
  // Reapply completed markers too: they may have been completed after the backup was taken.
  const markers = await ledger.allMarkers();
  if (expectedMarkers !== undefined && markers.length !== expectedMarkers) throw new Error("Deletion marker count differs from independent inventory");
  const users = await db.select({ id: user.id }).from(user);
  let accounts = 0, resourcesRemoved = 0;
  for (const { key, marker } of markers) {
    const account = users.find((row) => ledger.matches(marker, row.id));
    if (account) {
      if (marker.scope === "account") {
        await eraseAccountActiveData(account.id);
        users.splice(users.indexOf(account), 1);
        accounts++;
      } else {
        const table = resources[marker.scope as Exclude<DeletionScope, "account">];
        const rows = await db.select({ id: table.id }).from(table).where(eq(table.userId, account.id));
        const resource = rows.find((row) => ledger.matches(marker, account.id, row.id));
        if (resource) {
          await db.delete(table).where(and(eq(table.userId, account.id), eq(table.id, resource.id)));
          resourcesRemoved++;
        }
      }
    }
    await ledger.complete(key);
  }
  return { markers: markers.length, accounts, resourcesRemoved };
}
