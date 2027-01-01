import { fireEvent, render, screen } from '@testing-library/react';
import GearImport from '../../src/frontend/components/GearImport';

const db = vi.hoisted(() => ({ rows: [] as { id: string; data: { name: string } }[], saved: [] as { name: string; total: number }[], fail: '' }));
vi.mock('../../src/frontend/services/siteData', () => ({ listRows: async () => db.rows }));
vi.mock('../../src/frontend/services/firebase', () => ({ firebase: () => ({ db: {} }) }));
vi.mock('../../src/frontend/services/firebaseEnv', () => ({ writesEnabled: true, readOnlyMessage: '' }));
vi.mock('firebase/firestore/lite', () => ({
  Timestamp: { fromDate: () => null }, collection: () => null, doc: () => null, serverTimestamp: () => null,
  writeBatch: () => {
    const queued: typeof db.saved = [];
    const commit = async () => {
      if (db.fail) throw new Error(db.fail);
      db.saved.push(...queued);
    };
    return { set: (_ref: unknown, d: (typeof db.saved)[0]) => queued.push(d), commit };
  },
}));

const choose = (text: string) => {
  const file = new File([text], 'gear.csv', { type: 'text/csv' });
  file.text = async () => text;
  fireEvent.change(screen.getByLabelText('CSV file'), { target: { files: [file] } });
};
beforeEach(() => { Object.assign(db, { rows: [], saved: [], fail: '' }); });

it('shows what it would add, and saves only after the button', async () => {
  const onImported = vi.fn();
  render(<GearImport onImported={onImported} />);
  choose('Gear,Owned\nTent,3\nRope,2');
  const add = await screen.findByRole('button', { name: 'Add 2 items' });
  expect(db.saved).toEqual([]);
  db.rows = [{ id: 'r', data: { name: 'Rope' } }]; // someone added it meanwhile
  fireEvent.click(add);
  expect(await screen.findByText('Added 1 item.')).toBeInTheDocument();
  expect(db.saved).toMatchObject([{ name: 'Tent', total: 3 }]);
  expect(onImported).toHaveBeenCalled();
});

it('offers no import while the file has problems', async () => {
  render(<GearImport onImported={vi.fn()} />);
  choose('Gear,Owned\nTent,three');
  expect(await screen.findByRole('alert')).toHaveTextContent('Item 1, Tent');
  expect(screen.queryByRole('button', { name: /^Add/ })).not.toBeInTheDocument();
});

it('says why a save was not confirmed, reloads the list and lets them try again', async () => {
  db.fail = 'Offline.';
  const onImported = vi.fn();
  render(<GearImport onImported={onImported} />);
  choose('Gear,Owned\nTent,3');
  fireEvent.click(await screen.findByRole('button', { name: 'Add 1 item' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Couldn’t confirm the import: Offline.');
  expect(onImported).toHaveBeenCalled();
  expect(screen.getByRole('button', { name: 'Add 1 item' })).toBeEnabled();
});
