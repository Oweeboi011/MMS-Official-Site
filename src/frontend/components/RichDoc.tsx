import { Fragment, type ReactNode } from 'react';
import { BULLET } from '../lib/richEdit';
import { youtubeId } from '../lib/youtube';
import YouTubeEmbed from './YouTubeEmbed';

// Officer-written rich text: blank line = paragraph, "- " lines = list, **bold**, *italic*, [label](https://…);
// a YouTube link alone on a line plays as a video.
// Built as elements, never as HTML; links must be https.

// One marked span at `i`, or null: **bold**, *italic*, [label](https://…). A plain scan, no backtracking regex.
function span(text: string, i: number, key: number): { node: ReactNode; end: number } | null {
  if (text.startsWith('**', i)) {
    const end = text.indexOf('**', i + 2);
    return end > i + 2 ? { node: <strong key={key}>{text.slice(i + 2, end)}</strong>, end: end + 2 } : null;
  }
  if (text[i] === '*') {
    const end = text.indexOf('*', i + 1);
    return end > i + 1 ? { node: <em key={key}>{text.slice(i + 1, end)}</em>, end: end + 1 } : null;
  }
  if (text[i] !== '[') return null;
  const mid = text.indexOf('](', i);
  const end = mid < 0 ? -1 : text.indexOf(')', mid);
  const url = end < 0 ? '' : text.slice(mid + 2, end);
  if (mid <= i + 1 || !url.startsWith('https://') || /\s/.test(url)) return null;
  return { node: <a key={key} href={url} target="_blank" rel="noopener noreferrer">{text.slice(i + 1, mid)}</a>, end: end + 1 };
}

function inline(text: string): ReactNode[] {
  const out: ReactNode[] = [];
  let plain = '';
  for (let i = 0; i < text.length;) {
    const found = span(text, i, out.length);
    if (found) {
      if (plain) out.push(plain);
      plain = '';
      out.push(found.node);
      i = found.end;
    } else {
      plain += text[i];
      i += 1;
    }
  }
  return plain ? [...out, plain] : out;
}

// Consecutive bullet lines form one list; other lines in a run are one paragraph with line breaks.
type Run = { kind: 'list' | 'text' | 'video'; lines: string[] };

const lineKind = (line: string): Run['kind'] => {
  if (youtubeId(line)) return 'video';
  return BULLET.test(line) ? 'list' : 'text';
};

function runs(chunk: string): Run[] {
  const out: Run[] = [];
  for (const line of chunk.split('\n').filter((l) => l.trim())) {
    const kind = lineKind(line);
    const last = out.at(-1);
    if (kind !== 'video' && last?.kind === kind) last.lines.push(line);
    else out.push({ kind, lines: [line] });
  }
  return out;
}

function RunView({ run }: { run: Run }) {
  if (run.kind === 'video') return <YouTubeEmbed id={youtubeId(run.lines[0])} title="Video" />;
  if (run.kind === 'list') return <ul>{run.lines.map((l, j) => <li key={j}>{inline(l.replace(BULLET, ''))}</li>)}</ul>;
  return <p>{run.lines.map((l, j) => <Fragment key={j}>{j > 0 && <br />}{inline(l)}</Fragment>)}</p>;
}

export default function RichDoc({ text }: { text: string }) {
  return (
    <div className="prose">
      {text.split(/\n\s*\n/).flatMap((chunk, i) => runs(chunk).map((run, k) => <RunView key={`${i}-${k}`} run={run} />))}
    </div>
  );
}
