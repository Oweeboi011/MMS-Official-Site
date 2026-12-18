import { useEffect, useState } from 'react';
import { meetingCodec, meetingColumns, resourceCodec, resourceColumns } from '../../data/climbPrivate';
import { rowsFromForm, rowsProblem, rowsToForm } from '../../data/records';
import RecordsInput from '../RecordsInput';

type Links = { meetings: unknown; resources: unknown };
export interface LinksStore { load: () => Promise<Links>; save: (v: Links) => Promise<void> }
interface Props { store: LinksStore; title: string; meetingsLabel: string; resourcesLabel?: string; run: (a: () => Promise<void>) => Promise<boolean>; busy: boolean }

// Private meetings + links (climbPrivate for registrants, eventPrivate for trainees). Keep `store` stable: it drives the load.
export default function MeetingsEditor({ store, title, meetingsLabel, resourcesLabel = 'Resources', run, busy }: Props) {
  const [meetings, setMeetings] = useState<string | null>(null);
  const [resources, setResources] = useState('[]');
  const [problem, setProblem] = useState('');
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let live = true;
    store.load().then((d) => {
      if (!live) return;
      setMeetings(rowsToForm(meetingCodec.decode(d.meetings)));
      setResources(rowsToForm(resourceCodec.decode(d.resources)));
    }, () => { if (live) setFailed(true); });
    return () => { live = false; };
  }, [store]);
  // Never offer an empty form after a failed load: saving it would replace what is stored.
  if (failed) return <p role="alert">Could not load the saved meetings and {resourcesLabel.toLowerCase()}. Reload the page to edit them.</p>;
  if (meetings === null) return null;
  const save = () => {
    const p = rowsProblem(meetingsLabel, meetingColumns, rowsFromForm(meetings)) ?? rowsProblem(resourcesLabel, resourceColumns, rowsFromForm(resources));
    setProblem(p ?? '');
    if (!p) void run(() => store.save({ meetings: meetingCodec.encode(rowsFromForm(meetings)), resources: resourceCodec.encode(rowsFromForm(resources)) }));
  };
  return (
    <details className="register-section">
      <summary><strong>{title}</strong></summary>
      <RecordsInput id="pcm" label={meetingsLabel} columns={meetingColumns} value={meetings} disabled={busy} onChange={setMeetings} />
      <RecordsInput id="res" label={resourcesLabel} columns={resourceColumns} value={resources} disabled={busy} onChange={setResources} />
      {problem && <p role="alert" className="field-error">{problem}</p>}
      <button type="button" className="btn btn-primary" disabled={busy} onClick={save}>Save meetings and {resourcesLabel.toLowerCase()}</button>
    </details>
  );
}
