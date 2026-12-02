// Which in-app notification (if any) a task write should send: only when the task gains a new owner,
// and not when people assign a task to themselves.
export function assignmentNotice(before, after, taskId) {
  const uid = after?.ownerUid || "";
  if (!uid || uid === (before?.ownerUid || "")) return null;
  // Tasks written by this site carry the editor's uid; older ones only a name.
  if (after.updatedBy ? after.updatedBy === uid : after.ownerName && after.ownerName === after.updatedByName) return null;
  const due = after.dueDate ? ` Due ${after.dueDate}.` : "";
  return {
    id: `task_${taskId}_${uid}`,
    userId: uid,
    type: "task_assigned",
    title: `New task: ${after.title}`,
    message: `${after.updatedByName || "An officer"} assigned this to you.${due}`,
    link: "/account/tasks",
  };
}
