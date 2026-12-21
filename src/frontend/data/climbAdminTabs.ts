// The climb admin page in four jobs instead of one long scroll (owner 2026-12-22).
export const CLIMB_TABS = [
  { id: 'registrations', label: 'Registrations' },
  { id: 'money', label: 'Money' },
  { id: 'logistics', label: 'Logistics' },
  { id: 'report', label: 'Post-climb report' },
] as const;
export type ClimbTab = (typeof CLIMB_TABS)[number]['id'];

// ?tab= wins; otherwise a completed climb opens on its report, any other on registrations.
export function climbTab(param: string | null, completed: boolean): ClimbTab {
  const asked = CLIMB_TABS.find((t) => t.id === param);
  if (asked) return asked.id;
  return completed ? 'report' : 'registrations';
}
