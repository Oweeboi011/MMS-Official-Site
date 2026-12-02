// Which in-app notification (if any) a task write should send: whenever the task gains a new owner,
// including people who assign a task to themselves (owner ask 2026-12-02). The bell opens that task.
export function assignmentNotice(before, after, taskId) {
  const uid = after?.ownerUid || "";
  if (!uid || uid === (before?.ownerUid || "")) return null;
  const self = after.updatedBy ? after.updatedBy === uid : Boolean(after.ownerName) && after.ownerName === after.updatedByName;
  const due = after.dueDate ? ` Due ${after.dueDate}.` : "";
  const who = self ? "You assigned this to yourself." : (after.updatedByName || "An officer") + " assigned this to you.";
  return {
    id: `task_${taskId}_${uid}`,
    userId: uid,
    type: "task_assigned",
    title: `New task: ${after.title}`,
    message: who + due,
    link: `/admin/tasks?task=${taskId}`,
  };
}
