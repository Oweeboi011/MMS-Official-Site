import { describe, expect, it } from 'vitest';
import { createPatch, mergePatch, nicknamePatch, placeholderEmail } from '../../tools/admin/rosterPlan.mjs';

const year = 2026;

describe('roster import plan', () => {
  it('fills only blank membership fields, batch from the directory, not the number', () => {
    const taken = new Map<string, string>();
    expect(mergePatch({ displayName: 'Ana' }, { uid: 'a', memberNo: '11-000233', batch: '2008' }, taken, year))
      .toEqual({ patch: { memberNo: '11-000233', accountType: 'member', memberSince: 2008 }, notes: [] });
    expect(mergePatch({ accountType: 'member', memberSince: 2021 }, { uid: 'b', memberNo: '22-000356', batch: '2022' }, taken, year))
      .toEqual({ patch: { memberNo: '22-000356' }, notes: ['keeps batch 2021 (directory 2022)'] });
  });

  it('refuses guests, missing accounts and numbers held by someone else', () => {
    const taken = new Map([['94-000001', 'other']]);
    expect(mergePatch({ accountType: 'guest' }, { uid: 'a', memberNo: '94-000002', batch: '' }, taken, year).patch).toEqual({});
    expect(mergePatch(undefined, { uid: 'a', memberNo: '94-000002', batch: '' }, taken, year).notes).toEqual(['account not found']);
    expect(mergePatch({}, { uid: 'a', memberNo: '94-000001', batch: '' }, taken, year).notes).toEqual(['number already on other']);
  });

  it('creates on a placeholder email once per number, leaving an unknown batch blank', () => {
    const taken = new Map<string, string>();
    expect(createPatch({ memberNo: '13-000262', name: ' Helen Mae De Leon ', batch: '' }, taken, year)).toEqual({
      displayName: 'Helen Mae De Leon', email: 'no-email+13-000262@metropolitanms.invalid', role: 'member', addedBy: 'roster-import', accountType: 'member', memberNo: '13-000262',
    });
    expect(createPatch({ memberNo: '13-000262', name: 'Again', batch: '' }, taken, year)).toBeNull();
    expect(placeholderEmail('94-000001')).toMatch(/\.invalid$/);
  });
});

describe('nickname import', () => {
  it('fills only an empty nickname, trimmed and capped', () => {
    expect(nicknamePatch({ nickname: '' }, ' Jobs ')).toEqual({ nickname: 'Jobs' });
    expect(nicknamePatch({}, 'x'.repeat(70))).toEqual({ nickname: 'x'.repeat(60) });
    expect(nicknamePatch({ nickname: 'Jobs' }, 'Jobs')).toBeNull();
    expect(nicknamePatch({ nickname: 'Bert' }, 'Jobs')).toEqual({ keep: 'Bert' });
    expect(nicknamePatch(undefined, 'Jobs')).toBeNull();
    expect(nicknamePatch({}, ' ')).toBeNull();
  });
});
