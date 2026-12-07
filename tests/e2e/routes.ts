import { readFileSync } from 'node:fs';
import { publicPaths } from '../../tools/sitemap-plugin';

// Every static route in App.tsx (no required :params, no redirects) plus the sitemap pages, so a new page gets axe checks
// without editing a list (#463). Signed-in views stay in signedin-pages.spec.ts.
const app = readFileSync('src/frontend/App.tsx', 'utf8');
// A trailing optional param ("/admin/members/:uid?") still has its static page.
const appRoutes = [...app.matchAll(/<Route path="([^":*]+?)(?:\/:\w+\?)?" element=\{(?!<(?:Navigate|ParamRedirect)\b)/g)].map((m) => m[1]);

export const axePaths = () => [...new Set([...publicPaths(), ...appRoutes])];
