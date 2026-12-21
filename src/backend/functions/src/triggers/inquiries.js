import * as logger from "firebase-functions/logger";
import { onDocumentCreated } from "firebase-functions/v2/firestore";
import { db } from "../shared/admin.js";
import { createNotification } from "../shared/registrationOps.js";

const INTEREST = { membership: "membership", climb: "joining a climb", other: "something else" };

// New membership inquiry → an in-app notice for every admin (the message itself stays in Site content → Inquiries).
export async function notifyInquiry(id, inquiry) {
  const admins = await db.collection("users").where("role", "==", "admin").get();
  const name = String(inquiry?.name || "Someone").slice(0, 60);
  const about = INTEREST[inquiry?.interest] ?? "MMS";
  await Promise.all(admins.docs.map((admin) => createNotification({
    id: `inquiry_${id}_${admin.id}`, // a retried event rewrites the same notice
    userId: admin.id,
    type: "membership_inquiry",
    title: "New inquiry",
    message: `${name} asked about ${about}. Reply by email, then set Follow-up.`,
    link: "/admin/site-content?tab=inquiries",
  })));
  return admins.size;
}

export const onInquiryCreated = onDocumentCreated({ document: "inquiries/{id}", database: "openclimbs" }, async (event) => {
  const sent = await notifyInquiry(event.params.id, event.data?.data());
  logger.info("[onInquiryCreated] admins notified", { sent });
});
