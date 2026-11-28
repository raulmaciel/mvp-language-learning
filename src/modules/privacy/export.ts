import "@/shared/server-only";
import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import { user } from "@/db/schema/auth";
import { learnerProfile, availabilityWindow } from "@/db/schema/profile";
import { studySession } from "@/db/schema/study";
import { learnerMaterial, studyItem, itemContext, itemList, itemListEntry, contentWriteRequest } from "@/db/schema/learner-content";
import { reviewCard, reviewEvent } from "@/db/schema/review";
import { writingDocument, writingVersion, sessionItem } from "@/db/schema/practice";
import { learnerGoal } from "@/db/schema/goals";
import { aiUsageDaily, aiRequestAudit, aiRequestResult } from "@/db/schema/ai";
import { PublicError } from "@/shared/http";

export async function exportPersonalData(userId: string) {
  const [accountRows, profileRows, windows, sessions, materials, items, itemContexts, itemLists, listEntries, writeRequests, reviewCards, reviewEvents, writings, writingVersions, sessionItems, goals, aiUsage, aiRequests, aiResults] = await Promise.all([
    db.select({ id: user.id, name: user.name, email: user.email, emailVerified: user.emailVerified, createdAt: user.createdAt }).from(user).where(eq(user.id, userId)),
    db.select().from(learnerProfile).where(eq(learnerProfile.authUserId, userId)),
    db.select().from(availabilityWindow).where(eq(availabilityWindow.userId, userId)),
    db.select().from(studySession).where(eq(studySession.userId, userId)),
    db.select().from(learnerMaterial).where(eq(learnerMaterial.userId, userId)),
    db.select().from(studyItem).where(eq(studyItem.userId, userId)),
    db.select().from(itemContext).where(eq(itemContext.userId, userId)),
    db.select().from(itemList).where(eq(itemList.userId, userId)),
    db.select({ id: itemListEntry.listId, itemId: itemListEntry.studyItemId, sortOrder: itemListEntry.sortOrder }).from(itemListEntry).innerJoin(itemList, eq(itemListEntry.listId, itemList.id)).where(eq(itemList.userId, userId)),
    db.select().from(contentWriteRequest).where(eq(contentWriteRequest.userId, userId)),
    db.select().from(reviewCard).where(eq(reviewCard.userId, userId)),
    db.select().from(reviewEvent).where(eq(reviewEvent.userId, userId)),
    db.select().from(writingDocument).where(eq(writingDocument.userId, userId)),
    db.select().from(writingVersion).where(eq(writingVersion.userId, userId)),
    db.select({ sessionId: sessionItem.sessionId, itemId: sessionItem.studyItemId, role: sessionItem.role }).from(sessionItem).innerJoin(studySession, eq(sessionItem.sessionId, studySession.id)).where(eq(studySession.userId, userId)),
    db.select().from(learnerGoal).where(eq(learnerGoal.userId, userId)),
    db.select().from(aiUsageDaily).where(eq(aiUsageDaily.userId, userId)),
    db.select().from(aiRequestAudit).where(eq(aiRequestAudit.userId, userId)),
    db.select({ auditId: aiRequestResult.auditId, responseJson: aiRequestResult.responseJson }).from(aiRequestResult).innerJoin(aiRequestAudit, eq(aiRequestResult.auditId, aiRequestAudit.id)).where(eq(aiRequestAudit.userId, userId)),
  ]);
  const account = accountRows[0];
  if (!account) throw new PublicError("NOT_FOUND", 404);
  return { generatedAt: new Date().toISOString(), account, profile: profileRows[0] ?? null, windows, sessions, materials, items, itemContexts, itemLists, listEntries, writeRequests, reviewCards, reviewEvents, writings: writings.map((row) => ({ ...row, versions: writingVersions.filter((version) => version.documentId === row.id) })), sessionItems, goals: goals[0] ?? null, aiUsage, aiRequests, aiResults };
}
