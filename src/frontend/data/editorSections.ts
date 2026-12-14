// Grouped editor (Edit climb): fields by section, with what each section is for and how far it is filled in.
import type { CollectionSpec, Field, FormValues } from './siteSchemas';

export interface EditorSection {
  title: string; // '' = fields before the first section (shown above the groups)
  note?: string;
  fields: Field[]; // only those shown for the current values
  filled: number; // of the non-checkbox fields: a checkbox is never "empty"
  total: number;
  missing: string[]; // required fields still blank (labels)
}

const isFilled = (v: string | boolean | undefined) => (typeof v === 'boolean' ? v : Boolean(v?.trim()));

const blank = (title: string, note?: string): EditorSection => ({ title, note, fields: [], filled: 0, total: 0, missing: [] });

function add(s: EditorSection, f: Field, values: FormValues) {
  s.fields.push(f);
  const filled = isFilled(values[f.key]);
  if (f.kind !== 'bool') {
    s.total += 1;
    if (filled) s.filled += 1;
  }
  if (f.required && !filled) s.missing.push(f.label);
}

export function editorSections(spec: CollectionSpec, values: FormValues): EditorSection[] {
  const out: EditorSection[] = [blank('')];
  for (const f of spec.fields) {
    if (f.section) out.push(blank(f.section, spec.sectionNotes?.[f.section]));
    if (!f.showIf || f.showIf(values)) add(out[out.length - 1], f, values);
  }
  return out.filter((s) => s.fields.length);
}
