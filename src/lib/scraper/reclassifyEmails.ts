// Reusable routine to reclassify legacy leads whose generic company inboxes
// (info@, hello@, sales@, support@, tienda@, etc.) were previously marked "verified".
import { isGenericEmail } from "../emailClassifier";
import { listLeads, updateLeadConfirmedInfo } from "../leadsDb";

export interface ReclassifySummary {
  scanned: number;
  downgradedToInferred: number;
  updatedIds: string[];
}

export async function reclassifyLegacyGenericEmails(): Promise<ReclassifySummary> {
  const leads = await listLeads();
  const updatedIds: string[] = [];

  for (const lead of leads) {
    const email = String(lead.email || "").trim().toLowerCase();
    if (!email || !email.includes("@")) continue;
    if (lead.emailStatus === "verified" && isGenericEmail(email)) {
      const updated = await updateLeadConfirmedInfo(lead.id, {
        emailStatus: "inferred",
      });
      if (updated) updatedIds.push(lead.id);
    }
  }

  return {
    scanned: leads.length,
    downgradedToInferred: updatedIds.length,
    updatedIds,
  };
}
