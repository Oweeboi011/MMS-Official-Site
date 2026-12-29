// Committee task checklist stored as text: one line per item. No imports, so tasks.ts and taskExtras.ts can both use it.
export interface CheckItem { text: string; done: boolean; remark?: string; assignee?: { uid: string; name: string } }

// The whole stored text, assignee ids included. Mirrors firestore.rules (taskIsValid).
export const CHECKLIST_MAX = 10_000;

// Tabs split item, remark and assignee ("uid name"); inputs cannot type one. Remark line breaks are stored as U+2028.
const LS = '\u2028';
const split = (rest: string, done: boolean): CheckItem => {
  const [text, ...extra] = rest.split('\t');
  const who = extra.length > 1 ? /^(\S+) (.+)$/.exec(extra[extra.length - 1]) : null;
  if (who) extra.pop();
  const remark = extra.join(' ').replaceAll(LS, '\n');
  return { text, done, ...(extra.length && (remark || !who) ? { remark } : {}), ...(who ? { assignee: { uid: who[1], name: who[2] } } : {}) };
};

// "[x] done thing" or "[ ] open thing", then optional tab fields; a plain line counts as open.
export const parseChecklist = (s: string): CheckItem[] =>
  s.split('\n').filter((l) => l.trim()).map((line) => {
    const l = line.trimStart();
    const m = /^\[([ xX])\] ?(.*)$/s.exec(l);
    // Item text keeps its trailing space so a person can type a multi-word item in the editor.
    return m ? split(m[2], m[1] !== ' ') : split(l.trimEnd(), false);
  });

const oneLine = (s: string) => s.replace(/[\t\r\n]/g, ' ');
const keepBreaks = (s: string) => s.replace(/\t/g, ' ').replace(/\r\n?|\n/g, LS);

export const formatChecklist = (items: CheckItem[]): string =>
  items.map((i) => {
    const remark = i.remark ? '\t' + keepBreaks(i.remark) : '';
    const who = i.assignee?.uid ? '\t' + keepBreaks(i.remark ?? '') + '\t' + oneLine(i.assignee.uid) + ' ' + (oneLine(i.assignee.name).trim() || i.assignee.uid) : '';
    return `[${i.done ? 'x' : ' '}] ${oneLine(i.text)}${who || remark}`;
  }).join('\n');

export function checklistProgress(s: string): string {
  const items = parseChecklist(s);
  return items.length ? `${items.filter((i) => i.done).length}/${items.length}` : '';
}

// Shown while editing, from 80% of the limit, so it never first appears as a refused save.
export function checklistRoom(s: string): string {
  const left = CHECKLIST_MAX - s.length;
  if (left < 0) return `Checklist is too long by ${(-left).toLocaleString('en')} characters. Shorten it or split the task.`;
  return left <= CHECKLIST_MAX * 0.2 ? `Checklist is almost full: ${left.toLocaleString('en')} characters left.` : '';
}

export const openItemsFor = (s: string, uid: string) => parseChecklist(s).filter((i) => !i.done && i.assignee?.uid === uid);

// Plain-text line for exports: names, never account ids.
const itemText = (i: CheckItem) => {
  const remark = i.remark?.trim() ? ' — ' + i.remark.trim() : '';
  const who = i.assignee ? ' (' + i.assignee.name + ')' : '';
  return `[${i.done ? 'x' : ' '}] ${i.text}${remark}${who}`;
};
export const checklistText = (s: string): string => parseChecklist(s).map(itemText).join('; ');
