import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import CloseoutPanel from '../../src/frontend/components/admin/CloseoutPanel';
import { toAdminReg } from '../../src/frontend/data/adminRegistrations';
import AdminCloseoutsPage from '../../src/frontend/pages/AdminCloseoutsPage';

const service = vi.hoisted(() => ({
  report: null as null | Record<string, unknown>,
  saves: [] as Array<Record<string, unknown>>,
  loads: 0,
  conflict: false,
  reviewVersion: 1,
}));

vi.mock('../../src/frontend/components/admin/RegistrationTable', () => ({
  AdminGate: ({ children }: { children: () => React.ReactNode }) => children(),
}));
vi.mock('../../src/frontend/services/climbCloseouts', () => ({
  loadCloseout: async () => {
    service.loads += 1;
    return service.report;
  },
  saveCloseout: async (input: Record<string, unknown>) => {
    service.saves.push(input);
    if (service.conflict) {
      service.conflict = false;
      service.report = { ...service.report, narrative: 'Newer saved report', revision: 3 };
      throw new Error('The report changed since you opened it.');
    }
    service.report = {
      climbId: 'c1',
      title: 'Mt. Test',
      status: input.status,
      narrative: input.narrative,
      actualDates: input.actualDates,
      actualLocation: input.actualLocation,
      actualItinerary: input.actualItinerary,
      feedback: input.feedback,
      attendance: input.attendance,
      attendanceConfirmed: input.attendanceConfirmed,
      revision: Number(input.expectedRevision) + 1,
      planSnapshot: { title: 'Mt. Test', dates: '2026-01-03', location: 'Planned trail', itinerary: [] },
      financial: {
        verifiedCollections: 100, refunds: 0, actualExpenses: 20, outstandingBalances: 0,
        unverifiedPayments: 0, unpricedRegistrations: 0, surplus: 80, shortfall: 0, handoverAmount: 80,
        handoverDate: input.handoverDate, recipient: input.recipient,
      },
      reviewStatus: input.status === 'submitted' ? 'pending' : '',
      reviewNote: '',
    };
  },
  loadCloseouts: async () => [{
    climbId: 'c1', title: 'Mt. Test', status: 'submitted', reviewStatus: 'pending',
    submissionVersion: service.reviewVersion, narrative: `Report version ${service.reviewVersion}`,
    financial: { handoverAmount: 100 },
  }],
  reviewCloseout: async () => {
    service.reviewVersion += 1;
    throw new Error('A newer report has been filed.');
  },
}));

describe('Open Climb closeout panel', () => {
  beforeEach(() => {
    sessionStorage.clear(); // a draft the last test left unsaved
    service.report = null;
    service.saves = [];
    service.loads = 0;
    service.conflict = false;
    service.reviewVersion = 1;
  });

  it('saves a draft first to load verified financial totals, then requires handover data to submit', async () => {
    const regs = [toAdminReg('reg-1', { name: 'Member One', status: 'confirmed', guests: [{ name: 'Guest One' }] })];
    render(
      <MemoryRouter>
        <CloseoutPanel
          climbId="c1"
          climbStatus="completed"
          training={false}
          postponed={false}
          regs={regs}
        />
      </MemoryRouter>,
    );

    expect(await screen.findByText(/Save a draft to calculate the financial totals/)).toBeInTheDocument();
    const submit = screen.getByRole('button', { name: 'Submit both reports to ExeCom' });
    expect(submit).toBeDisabled();
    fireEvent.change(screen.getByLabelText('What happened on the climb'), { target: { value: 'All members completed the hike.' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save draft' }));

    await waitFor(() => expect(service.saves).toHaveLength(1));
    expect(service.saves[0]).toMatchObject({ status: 'draft', narrative: 'All members completed the hike.' });
    expect(service.saves[0].requestId).toEqual(expect.any(String));
    expect(await screen.findByText(/Surplus ₱80/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Submit both reports to ExeCom' })).toBeDisabled();

    fireEvent.change(screen.getByLabelText('Actual climb dates'), { target: { value: '2026-01-04' } });
    expect(screen.getByText(/Actual dates differ/)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Actual location'), { target: { value: 'Actual trail' } });
    fireEvent.change(screen.getByLabelText('Actual itinerary and changes'), { target: { value: 'Summit reached at noon.' } });
    fireEvent.change(screen.getByLabelText('Lessons learned'), { target: { value: 'Improve water planning.' } });
    fireEvent.change(screen.getByLabelText('Classification'), { target: { value: 'Training Climb' } });
    fireEvent.change(screen.getByLabelText('Trail class'), { target: { value: 'Class 4' } });
    fireEvent.change(screen.getByLabelText('Positive points'), { target: { value: 'Good pace' } });
    fireEvent.click(screen.getByLabelText('Pre-climb: Member One'));
    expect(screen.getByLabelText('Climb proper: Member One')).toBeChecked(); // confirmed people start ticked
    fireEvent.click(screen.getAllByLabelText(/^Climb proper:/)[1]); // the guest was a no-show
    fireEvent.click(screen.getByLabelText('I checked the roster; unmarked people did not attend.'));
    fireEvent.change(screen.getByLabelText('Handover date'), { target: { value: '2026-01-05' } });
    fireEvent.change(screen.getByLabelText('ExeCom recipient'), { target: { value: 'Treasurer' } });
    fireEvent.change(screen.getByLabelText('Strava / Garmin link (https)'), { target: { value: 'strava.app/x' } });
    expect(screen.getByText('Use a link that starts with https://')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Submit both reports to ExeCom' })).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Strava / Garmin link (https)'), { target: { value: 'https://strava.app/x' } });
    expect(screen.getByRole('button', { name: 'Submit both reports to ExeCom' })).toBeEnabled();
    fireEvent.click(screen.getByRole('button', { name: 'Submit both reports to ExeCom' }));
    await waitFor(() => expect(service.saves).toHaveLength(2));
    expect(service.saves[1]).toMatchObject({
      status: 'submitted',
      actualDates: '2026-01-04',
      actualLocation: 'Actual trail',
      actualItinerary: 'Summit reached at noon.',
      feedback: 'Improve water planning.',
      attendance: ['reg-1'],
      attendanceConfirmed: true,
      handoverDate: '2026-01-05',
      recipient: 'Treasurer',
      details: { classification: 'Training Climb', trailClass: 'Class 4', positivePoints: 'Good pace', stravaLink: 'https://strava.app/x', preClimb: ['reg-1'], officials: [] },
    });
    expect(service.saves[1].requestId).not.toBe(service.saves[0].requestId);
  });

  it.each([
    ['training', { climbStatus: 'completed', training: true, postponed: false }],
    ['postponed', { climbStatus: 'completed', training: false, postponed: true }],
    ['unfinished', { climbStatus: 'open', training: false, postponed: false }],
  ])('does not load or render closeout for %s climbs', async (_label, props) => {
    const initialLoads = service.loads;
    const rendered = render(
      <MemoryRouter>
        <CloseoutPanel climbId="c1" regs={[]} {...props} />
      </MemoryRouter>,
    );

    await waitFor(() => expect(service.loads - initialLoads).toBe(0));
    expect(rendered.container).toBeEmptyDOMElement();
  });

  it('preserves edits after a stale save and lets the officer load the newer report', async () => {
    service.report = {
      climbId: 'c1', status: 'draft', revision: 2, narrative: 'Original report', attendance: [],
      actualDates: '', actualLocation: '', actualItinerary: '', feedback: '', attendanceConfirmed: false,
    };
    service.conflict = true;
    render(<MemoryRouter><CloseoutPanel climbId="c1" climbStatus="completed" training={false} postponed={false} regs={[]} /></MemoryRouter>);
    const narrative = await screen.findByLabelText('What happened on the climb');
    fireEvent.change(narrative, { target: { value: 'My unsaved changes' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save draft' }));
    expect(await screen.findByText(/The report changed since you opened it/)).toHaveAttribute('role', 'alert');
    expect(service.saves[0]).toMatchObject({ expectedRevision: 2 });
    expect(narrative).toHaveValue('My unsaved changes');
    fireEvent.click(screen.getByRole('button', { name: 'Discard my edits and load saved report' }));
    expect(narrative).toHaveValue('Newer saved report');
    fireEvent.click(screen.getByRole('button', { name: 'Save draft' }));
    await waitFor(() => expect(service.saves[1]).toMatchObject({ expectedRevision: 3, narrative: 'Newer saved report' }));
  });

  it('does not carry a review note or handover confirmation into a newer filing', async () => {
    render(<MemoryRouter><AdminCloseoutsPage /></MemoryRouter>);
    const note = await screen.findByLabelText('Review note');
    fireEvent.change(note, { target: { value: 'Version one note' } });
    fireEvent.click(screen.getByLabelText('I confirm ExeCom received the recorded handover.'));
    fireEvent.click(screen.getByRole('button', { name: 'Approve report' }));
    expect(await screen.findByText('Report version 2')).toBeInTheDocument();
    expect(screen.getByLabelText('Review note')).toHaveValue('');
    expect(screen.getByLabelText('I confirm ExeCom received the recorded handover.')).not.toBeChecked();
    expect(screen.getByRole('button', { name: 'Approve report' })).toBeDisabled();
  });
});
