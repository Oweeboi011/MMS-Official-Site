import { vi } from 'vitest';

vi.mock('../../src/frontend/services/firebase', () => ({ firebase: () => ({ db: {} }) }));
vi.mock('firebase/firestore/lite', () => ({ doc: () => ({}), getDoc: async () => ({ exists: () => false }) }));

const { withTrainingClimbFees, withTrainingClimbFeesOrNone } = await import('../../src/frontend/services/trainingClimbFees');

describe('training fees in overviews', () => {
  const training = { type: 'training', title: 'Old batch climb' }; // no schedule anywhere (legacy record)

  it('stays strict where fees are charged', async () => {
    await expect(withTrainingClimbFees('t1', training)).rejects.toThrow(/fee schedule is missing/);
  });

  it('counts a missing schedule as no fees on the dashboard and insights, so one record cannot blank the page', async () => {
    await expect(withTrainingClimbFeesOrNone('t1', training)).resolves.toEqual({ ...training, fees: [] });
  });
});
