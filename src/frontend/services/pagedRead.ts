// Reads a whole collection query in pages (Members #7), so counts aren't cut at one read's limit. `capped` = stopped at `max`.
import { documentId, getDocs, limit, orderBy, query, startAfter, type DocumentData, type Query, type QueryDocumentSnapshot } from 'firebase/firestore/lite';

const PAGE = 1000;

export async function readAll(base: Query<DocumentData>, max = 20_000): Promise<{ docs: QueryDocumentSnapshot<DocumentData>[]; capped: boolean }> {
  const docs: QueryDocumentSnapshot<DocumentData>[] = [];
  for (;;) {
    const last = docs.at(-1);
    const page = await getDocs(query(base, orderBy(documentId()), ...(last ? [startAfter(last)] : []), limit(PAGE)));
    docs.push(...page.docs);
    if (page.size < PAGE) return { docs, capped: false };
    if (docs.length >= max) return { docs, capped: true };
  }
}
