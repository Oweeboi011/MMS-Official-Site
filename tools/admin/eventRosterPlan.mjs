export const isValidRosterId = (id) => typeof id === 'string' && /^\d{4}-\d{2}-\d{2}-(m--)?[a-z0-9-]{1,80}$/.test(id);

export function planRosterOwners(entries, climbs, samples, eventId) {
  const owners = new Map();
  function reserve(rosterId, entryId, updateEntry, source, published, climbId, updateClimb) {
    if (!isValidRosterId(rosterId)) throw new Error(`Invalid roster ID: ${rosterId}`);
    const old = owners.get(rosterId);
    if (old) {
      if (source === 'sample' && old.source === 'entry' && old.published) return;
      throw new Error(`Roster ID ${rosterId} is shared; resolve the events before migration.`);
    }
    owners.set(rosterId, { rosterId, entryId, updateEntry, source, published, ...(climbId ? { climbId, updateClimb } : {}) });
  }
  for (const e of entries) {
    const d = e.data;
    if (typeof e.title !== 'string' || !e.title.trim() || typeof d?.date !== 'string' || !d.date) {
      throw new Error(`Calendar entry ${e.id} needs a title and date before migration.`);
    }
    const id = eventId({ start: d.date, title: e.title, course: d.course, rosterId: d.rosterId });
    if (/^\d{4}-\d{2}-\d{2}-m--/.test(id) !== (d.course === 'bmcm')) throw new Error(`Roster ID ${id} conflicts with its BMCM access.`);
    reserve(id, e.id, !d.rosterId, 'entry', e.status === 'published');
  }
  for (const climb of climbs) {
    if (!climb.climbId) throw new Error('A climb roster needs its climb ID before migration.');
    reserve(climb.proposedRosterId || eventId(climb), '', false, 'climb', climb.published, climb.climbId, !climb.rosterId);
  }
  for (const sample of samples) {
    const id = eventId(sample);
    reserve(id, `sample--${id}`, false, 'sample', true);
  }
  return [...owners.values()].map(({ rosterId, entryId, updateEntry, climbId, updateClimb }) => ({ rosterId, entryId, updateEntry, ...(climbId ? { climbId, updateClimb } : {}) }));
}
