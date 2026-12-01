// Which in-app notification (if any) a task write should send: only when the task gains a new owner,
// and not when people assign a task to themselves (the editor's name matches the owner's).
export function assignmentNotice(before, after, taskId) {
  const uid = after?.ownerUid || "";
  if (!uid || uid === (before?.ownerUid || "")) return null;
  if (after.ownerName && after.ownerName === after.updatedByName) return null;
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
