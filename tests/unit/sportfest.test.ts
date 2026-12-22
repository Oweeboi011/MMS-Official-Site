import {
  computeTribeTotals, duplicateIds, emptyPlacements, gamesForYear, placementsOf, pointsFromPlacement, scoreRows, toGame, toScore, years, needsResults, yearCounts, type Placement, type Score, boardYear, boardYears, yearProgress, gameDate, pointsLabel, playedOrder, boardGames, liveDoc, toLive, withLive } from '../../src/frontend/data/sportfest';

const score = (tribe: Score['tribe'], placement: Placement, points: number, gameId = 'g1'): Score => ({ id: `${gameId}${tribe}`, gameId, tribe, placement, points });

describe('pointsFromPlacement', () => {
  it('pays Class B 20/15/10/5 and scales Class A 5:3:2:1', () => {
    const places: Placement[] = [1, 2, 3, 4];
    expect(places.map((p) => pointsFromPlacement(p, 20, 'B'))).toEqual([20, 15, 10, 5]);
    expect(places.map((p) => pointsFromPlacement(p, 10, 'A'))).toEqual([10, 6, 4, 2]);
    expect(places.map((p) => pointsFromPlacement(p, 5, 'A'))).toEqual([5, 3, 2, 1]);
    expect(places.map((p) => pointsFromPlacement(p, 40, 'C'))).toEqual([40, 30, 20, 10]);
    expect(places.map((p) => pointsFromPlacement(p, 60, 'D'))).toEqual([60, 45, 30, 15]);
  });
});

describe('computeTribeTotals', () => {
  it('ranks by points, then golds, and counts medals and games', () => {
    const totals = computeTribeTotals([score('Aeta', 1, 20), score('Badjao', 2, 15), score('Aeta', 2, 15, 'g2'), score('Badjao', 1, 20, 'g2'), score('Mangyan', 3, 10)]);
    expect(totals.map((t) => t.tribe)).toEqual(['Aeta', 'Badjao', 'Mangyan', 'Tasaday']); // Aeta and Badjao tie on 35; both 1 gold, 1 silver → stable
    expect(totals[0]).toMatchObject({ tribe: 'Aeta', totalPoints: 35, gamesPlayed: 2, gold: 1, silver: 1 });
    expect(totals[3]).toMatchObject({ tribe: 'Tasaday', totalPoints: 0, gamesPlayed: 0 });
  });

  it('breaks a points tie by gold medals', () => {
    const totals = computeTribeTotals([score('Aeta', 1, 10), score('Badjao', 2, 10, 'g2')]);
    expect(totals[0].tribe).toBe('Aeta');
  });
});

describe('placements', () => {
  it('lets tied tribes share a place', () => {
    const rows = scoreRows({ gameClass: 'C', maxPoints: 20 }, { ...emptyPlacements(), Aeta: 1, Badjao: 1, Tasaday: 3 });
    expect(rows.map((r) => r.points)).toEqual([20, 20, 10]);
  });

  it('turns placements into priced score rows and back', () => {
    const rows = scoreRows({ gameClass: 'A', maxPoints: 10 }, { ...emptyPlacements(), Aeta: 2, Tasaday: 1 });
    expect(rows).toEqual([{ tribe: 'Aeta', placement: 2, points: 6 }, { tribe: 'Tasaday', placement: 1, points: 10 }]);
    expect(placementsOf([score('Aeta', 2, 6)])).toEqual({ ...emptyPlacements(), Aeta: 2 });
  });
});

describe('reading stored docs', () => {
  it('fills safe defaults for a game and drops a score with an unknown tribe', () => {
    expect(toGame('g1', { name: 'Tug of war', category: 'Sports', gameClass: 'A', maxPoints: 7, status: 'weird', year: 2026 })).toMatchObject({ gameClass: 'A', maxPoints: 10, status: 'upcoming', year: 2026 });
    expect(toGame('g2', { gameClass: 'D', maxPoints: 60 })).toMatchObject({ gameClass: 'D', maxPoints: 60 });
    expect(toGame('g3', { gameClass: 'Z', maxPoints: 5 })).toMatchObject({ gameClass: 'B', maxPoints: 20 });
    expect(toScore('s1', { gameId: 'g1', tribe: 'Vikings', placement: 1, points: 20 })).toBeNull();
    expect(toScore('s1', { gameId: 'g1', tribe: 'Aeta', placement: 1, points: 20 })).toMatchObject({ tribe: 'Aeta', placement: 1 });
  });

  it('lists the years newest first', () => {
    expect(years([toGame('a', { year: 2025 }), toGame('b', { year: 2026 }), toGame('c', { year: 2026 })])).toEqual([2026, 2025]);
  });
});

describe('yearly games', () => {
  const g = (id: string, name: string, year: number, status: string) => toGame(id, { name, category: 'Sports', gameClass: 'C', maxPoints: 40, status, year });

  it('flags upcoming stubs that repeat a played game', () => {
    const games = [g('a', 'Tug of war', 2026, 'completed'), g('b', 'tug of war ', 2026, 'upcoming'), g('c', 'Fire making', 2026, 'upcoming')];
    expect([...duplicateIds(games, new Set())]).toEqual(['b']);
    expect([...duplicateIds([g('a', 'Relay', 2026, 'upcoming'), g('b', 'Relay', 2026, 'upcoming')], new Set(['a']))]).toEqual(['b']);
  });

  it('copies last year’s games as upcoming, skipping ones already there', () => {
    const games = [g('a', 'Tug of war', 2026, 'completed'), g('b', 'Relay', 2026, 'completed'), g('c', 'Relay', 2027, 'upcoming')];
    expect(gamesForYear(games, 2026, 2027)).toEqual([{ name: 'Tug of war', category: 'Sports', date: '', status: 'upcoming', gameClass: 'C', maxPoints: 40, year: 2027 }]);
  });

  it('flags completed games without results and counts a year', () => {
    const done = toGame('a', { status: 'completed', year: 2026 });
    const live = toGame('b', { status: 'ongoing', year: 2026 });
    expect(needsResults(done, 0)).toBe(true);
    expect(needsResults(done, 2)).toBe(false);
    expect(needsResults(live, 0)).toBe(false);
    expect(yearCounts([{ game: done, placed: 0 }, { game: live, placed: 0 }, { game: toGame('c', {}), placed: 0 }]))
      .toEqual({ games: 3, upcoming: 1, ongoing: 1, completed: 1, noResults: 1 });
  });
});

describe('scoreboard years', () => {
  const g = (id: string, year: number, status: 'upcoming' | 'ongoing' | 'completed' = 'completed') => toGame(id, { name: id, year, status });
  const games = [g('a', 2025), g('b', 2026), g('c', 2026, 'ongoing'), g('d', 2026, 'upcoming')];
  it('offers every year with games plus this year', () => {
    expect(boardYears(games, 2027)).toEqual([2027, 2026, 2025]);
  });
  it('picks ?year=, else this year with games, else the latest', () => {
    expect(boardYear('2025', games, 2026)).toBe(2025);
    expect(boardYear('1999', games, 2026)).toBe(2026);
    expect(boardYear(null, games, 2027)).toBe(2026);
    expect(boardYear('2027', games, 2027)).toBe(2027);
  });
  it('counts games done and live', () => {
    const p = yearProgress(games.filter((x) => x.year === 2026));
    expect([p.total, p.done, p.live.map((x) => x.id)]).toEqual([3, 1, ['c']]);
  });
});

describe('scoreboard labels', () => {
  it('shows ISO dates as "May 9" and keeps free text', () => {
    expect([gameDate('2026-05-09'), gameDate('May 9-10'), gameDate('')]).toEqual(['May 9', 'May 9-10', '']);
  });
  it('says 1 pt, 2 pts', () => { expect([pointsLabel(1), pointsLabel(2)]).toEqual(['1 pt', '2 pts']); });
  it('puts live games first, then the latest', () => {
    const g = (id: string, date: string, status: 'ongoing' | 'completed') => toGame(id, { name: id, date, status, year: 2026 });
    expect([g('a', '2026-05-09', 'completed'), g('b', '2026-05-23', 'completed'), g('c', '2026-05-01', 'ongoing')].sort(playedOrder).map((x) => x.id)).toEqual(['c', 'b', 'a']);
  });
});

it('drops leftover duplicate stubs from the public board', () => {
  const played = toGame('p', { name: 'Cook Fest', year: 2026, status: 'completed' });
  const stub = toGame('s', { name: 'Cook Fest', year: 2026, status: 'upcoming' });
  const next = toGame('n', { name: 'Tug', year: 2026, status: 'upcoming' });
  const scores = [{ id: 'x', gameId: 'p', tribe: 'Aeta' as const, placement: 1 as const, points: 20 }];
  expect(boardGames([played, stub, next], scores, 2026).map((g) => g.id)).toEqual(['p', 'n']);
});

describe('live year summary', () => {
  const g1 = toGame('g1', { name: 'Tug', year: 2026, status: 'ongoing' });
  const old = toGame('g0', { name: 'Old', year: 2025, status: 'completed' });
  const s1 = { id: 's1', gameId: 'g1', tribe: 'Aeta' as const, placement: 1 as const, points: 20 };
  it('round-trips games and scores through the doc', () => {
    const live = toLive(2026, { ...liveDoc([g1], [s1]), updatedAt: { toMillis: () => 5 } });
    expect(live).toEqual({ year: 2026, games: [g1], scores: [s1], at: 5 });
  });
  it('ignores junk entries', () => {
    expect(toLive(2026, { games: [null, 3], scores: [{ tribe: 'Nope' }] })).toMatchObject({ games: [], scores: [], at: 0 });
  });
  it('swaps one year into the full lists', () => {
    const s0 = { id: 's0', gameId: 'g0', tribe: 'Aeta' as const, placement: 2 as const, points: 15 };
    const stale = { id: 'sx', gameId: 'g1', tribe: 'Badjao' as const, placement: 1 as const, points: 20 };
    const out = withLive({ games: [old, g1], scores: [s0, stale] }, { year: 2026, games: [g1], scores: [s1], at: 1 });
    expect(out.scores.map((s) => s.id)).toEqual(['s0', 's1']);
    expect(out.games.map((g) => g.id)).toEqual(['g0', 'g1']);
  });
});
