// Page speed figures (Core Web Vitals) for the admin Insights page.
export const VITALS_MAX = 1000; // newest loads read for the page
export interface Vital { at: number; path: string; lcp: number; inp: number | null; cls: number | null }
export interface RouteSpeed { path: string; loads: number; lcp: number; inp: number | null; cls: number | null; slow: boolean }

const DETAIL = /^\/(climbs|merch|events)\/[^/]+/;
// Google's "good" limits: main content within 2.5 s, response within 200 ms, layout shift under 0.1.
const GOOD = { lcp: 2500, inp: 200, cls: 0.1 };

// Detail pages count as one route; signed-in pages are not measured.
export function vitalsRoute(path: string): string {
  if (/^\/(admin|account)(\/|$)/.test(path)) return '';
  return path.replace(DETAIL, '/$1/:id').slice(0, 300);
}

// 75th percentile: three of four loads were this good or better.
export function p75(values: (number | null)[]): number | null {
  const sorted = values.filter((v): v is number => v !== null).sort((a, b) => a - b);
  return sorted.length ? sorted[Math.ceil(sorted.length * 0.75) - 1] : null;
}

// Most loaded pages first.
export function speedByRoute(rows: Vital[], max = 15): RouteSpeed[] {
  const by = new Map<string, Vital[]>();
  for (const r of rows) by.set(r.path, [...(by.get(r.path) ?? []), r]);
  return [...by].map(([path, list]) => {
    const lcp = p75(list.map((v) => v.lcp)) ?? 0;
    const inp = p75(list.map((v) => v.inp));
    const cls = p75(list.map((v) => v.cls));
    return { path, loads: list.length, lcp, inp, cls, slow: lcp > GOOD.lcp || (inp ?? 0) > GOOD.inp || (cls ?? 0) > GOOD.cls };
  }).sort((a, b) => b.loads - a.loads).slice(0, max);
}
