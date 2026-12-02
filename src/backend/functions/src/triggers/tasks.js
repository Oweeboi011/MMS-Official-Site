import * as logger from "firebase-functions/logger";
import { onDocumentWritten } from "firebase-functions/v2/firestore";
import { createNotification } from "../shared/registrationOps.js";
import { assignmentNotice } from "../shared/taskAssignment.js";

// ── Trigger: a task gets a new owner → bell notification for that person ─────
export const onTaskWritten = onDocumentWritten(
  { document: "tasks/{taskId}", database: "openclimbs" },
  async (event) => {
    const before = event.data?.before?.exists ? event.data.before.data() : null;
    const after = event.data?.after?.exists ? event.data.after.data() : null;
    const notice = assignmentNotice(before, after, event.params.taskId);
    if (!notice) return;
    try {
      await createNotification(notice);
    } catch (err) {
      logger.error("[onTaskWritten] notify failed", { taskId: event.params.taskId, err: err.message });
    }
  },
);
