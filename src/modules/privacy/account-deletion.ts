import "@/shared/server-only";
import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import { user, verification } from "@/db/schema/auth";
import { deletionLedger } from "@/modules/privacy/deletion-ledger";
import { PublicError } from "@/shared/http";

export async function deleteAccount(userId: string): Promise<void> {
  let ledger;
  try { ledger = deletionLedger(); } catch { throw new PublicError("DELETION_UNAVAILABLE", 503); }
  let key: string;
  try { key = await ledger.record("account", userId); } catch { throw new PublicError("DELETION_UNAVAILABLE", 503); }
  await eraseAccountActiveData(userId);
  try { await ledger.complete(key); } catch { throw new PublicError("DELETION_PENDING", 503); }
}

export async function eraseAccountActiveData(userId: string): Promise<void> {
  await db.transaction(async (tx) => {
    const [account] = await tx.select({ email: user.email }).from(user).where(eq(user.id, userId)).limit(1);
    if (!account) throw new PublicError("NOT_FOUND", 404);
    await tx.delete(verification).where(eq(verification.identifier, account.email));
    await tx.delete(user).where(eq(user.id, userId));
  });
}
