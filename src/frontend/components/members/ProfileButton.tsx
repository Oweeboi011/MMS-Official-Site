import { lazy, Suspense, useEffect, useState, useSyncExternalStore } from 'react';
import { committeeHeads, FOUNDER, groupRoles, isFounder, leadershipPosts, postsOf } from '../../data/memberContributions';
import { readSignedInHint, subscribeSignedInHint } from '../../lib/signedInHint';
import { loadProfileFacts, type ProfileFacts } from '../../services/profileFacts';
import { loadCommittees, loadOfficers } from '../../services/publicData';
import type { Doc } from '../../lib/firestoreRest';
import type { ProfileContext } from './PublicProfile';

const PublicProfile = lazy(() => import('./PublicProfile'));

interface Summary { uid: string; name: string; batch: number | null; roles: string[]; accountError: boolean; rolesError: boolean }

function summarize(uid: string, name: string, officerResult: PromiseSettledResult<Doc[] | null | undefined>, committeeResult: PromiseSettledResult<Doc[] | null | undefined>, accountResult: PromiseSettledResult<ProfileFacts>): Summary {
  const officers = officerResult.status === 'fulfilled' ? officerResult.value : undefined;
  const committees = committeeResult.status === 'fulfilled' ? committeeResult.value : undefined;
  const account = accountResult.status === 'fulfilled' ? accountResult.value : null;
  const roles = [
    ...(officers === undefined ? [] : postsOf(leadershipPosts(officers, { incoming: true }), uid, name).filter((role) => role.current)),
    ...(committees === undefined ? [] : committeeHeads(committees, uid, name).map((head) => head.role)),
  ];
  return {
    uid, name, batch: account?.batch ?? null,
    roles: [...roles, ...groupRoles(account?.groups ?? [], roles), ...(isFounder(name, uid) ? [FOUNDER] : [])].map((role) => [role.title, role.org, role.term].filter(Boolean).join(' · ')),
    accountError: accountResult.status === 'rejected',
    rolesError: officers === undefined || committees === undefined,
  };
}

function SummaryDetails({ current, name, publishedBatch, onRetry }: { current: Summary | null; name: string; publishedBatch?: string; onRetry: () => void }) {
  const { batch, roles, accountError, rolesError } = current ?? { batch: null, roles: [], accountError: false, rolesError: false };
  const label = batch ? String(batch) : publishedBatch;
  if (!label && !roles.length && !accountError && !rolesError) return null;
  return (
    <span className="profile-button-summary">
      {label && <small>Batch {label}</small>}
      {roles.map((role, i) => <small key={`${role}${i}`}>{role}</small>)}
      {accountError && <small role="status">Account roles and batch could not be loaded.</small>}
      {rolesError && <small role="status">Published roles could not be loaded.</small>}
      {(accountError || rolesError) && <button type="button" className="link-button" aria-label={`Retry member details for ${name}`} onClick={onRetry}>Retry</button>}
    </span>
  );
}

// `shownRole`: the role the card already prints, so a founder's own card doesn't say it twice.
export function MemberSummary({ uid, name, publishedBatch, shownRole }: { uid: string; name: string; publishedBatch?: string; shownRole?: string }) {
  const signedIn = useSyncExternalStore(subscribeSignedInHint, readSignedInHint, () => false);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!signedIn) return;
    let active = true;
    const facts = uid ? loadProfileFacts(uid) : Promise.resolve({ groups: [], batch: null });
    Promise.allSettled([loadOfficers(), loadCommittees(), facts]).then(([officerResult, committeeResult, accountResult]) => {
      if (active) setSummary(summarize(uid, name, officerResult, committeeResult, accountResult));
    });
    return () => { active = false; };
  }, [uid, name, signedIn, attempt]);

  const current = signedIn && summary?.uid === uid && summary.name === name ? summary : null;
  const lines = current && { ...current, roles: current.roles.filter((role) => shownRole !== FOUNDER.title || !role.startsWith(FOUNDER.title)) };
  return <SummaryDetails current={lines} name={name} publishedBatch={publishedBatch} onRetry={() => setAttempt((n) => n + 1)} />;
}

// A person's name that opens their public profile; the profile code loads only on click.
export default function ProfileButton({ uid, name, here, publishedBatch }: { uid: string; name: string; here?: ProfileContext; publishedBatch?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <span className="profile-button">
        <button type="button" className="link-button profile-name-link" aria-haspopup="dialog" onClick={() => setOpen(true)}><strong>{name}</strong></button>
        <MemberSummary uid={uid} name={name} publishedBatch={publishedBatch} shownRole={here?.role} />
      </span>
      {open && <Suspense fallback={null}><PublicProfile uid={uid} name={name} here={here} onClose={() => setOpen(false)} /></Suspense>}
    </>
  );
}
