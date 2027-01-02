import { fireEvent, screen, within } from '@testing-library/react';
import { renderAt } from '../helpers';
import { siteWorkflowCatalog } from '../../src/frontend/data/siteWorkflows';
import { workflowPages } from '../../src/frontend/data/siteWorkflowPages';
import type { SiteWorkflow } from '../../src/frontend/data/workflowModel';

const account = vi.hoisted(() => ({ uid: 'a1', email: 'officer@example.test', role: 'admin', groups: ['tcom'] as string[], membership: undefined as { accountType: string } | undefined }));
vi.mock('../../src/frontend/services/useAccount', () => ({ useAccount: () => ({ status: 'signedIn', account }) }));
vi.mock('../../src/frontend/components/admin/WorkflowDiagram', () => ({ default: () => null }));

const wait = { timeout: 5000 };

function expectEveryStepReachable(diagram: SiteWorkflow) {
  const [start] = Object.keys(diagram.steps);
  const reachable = new Set([start]);
  const pending = [start];
  while (pending.length) {
    const current = pending.shift();
    for (const [source, target] of diagram.connections) {
      if (source === current && !reachable.has(target)) {
        reachable.add(target);
        pending.push(target);
      }
    }
  }
  expect([...reachable].sort(), `${diagram.title}: unreachable steps`).toEqual(Object.keys(diagram.steps).sort());
}

describe('admin: site workflow', () => {
  beforeEach(() => { account.role = 'admin'; account.groups = ['tcom']; account.membership = undefined; });

  it('gives every process a starting point and resolves each nested workflow and branch', () => {
    expect(siteWorkflowCatalog.size).toBeGreaterThan(15);
    for (const diagram of siteWorkflowCatalog.values()) {
      expect(diagram.audience, diagram.title).toBeTruthy();
      expect(diagram.startHere, diagram.title).toBeTruthy();
      for (const [source, target] of diagram.connections) {
        expect(diagram.steps[source], `${diagram.title}: unknown source ${source}`).toBeDefined();
        expect(diagram.steps[target], `${diagram.title}: unknown target ${target}`).toBeDefined();
      }
      expectEveryStepReachable(diagram);
      for (const [id, item] of Object.entries(diagram.steps)) {
        const branches = diagram.connections.filter(([source]) => source === id);
        if (item.kind === 'decision' && branches.length > 1) {
          expect(branches.every(([, , label]) => Boolean(label)), `${diagram.title}: unlabeled outcome from ${id}`).toBe(true);
        }
      }
      for (const item of Object.values(diagram.steps)) {
        if (item.detailWorkflow) expect(siteWorkflowCatalog.has(item.detailWorkflow), `${diagram.title}: unknown detail ${item.detailWorkflow}`).toBe(true);
      }
    }
  });

  it('covers standalone routes in the Page guide', () => {
    const destinations = workflowPages.flatMap((section) => section.pages.map((item) => item.to).filter(Boolean));
    for (const path of [
      '/search', '/help', '/activities/open-climbs/guide', '/surveys', '/privacy', '/credits',
      '/activities/upcoming', '/activities/special-events', '/membership/benefits', '/membership/login', '/admin/insights',
    ]) {
      expect(destinations, `Page guide does not include ${path}`).toContain(path);
    }
    const trainingAssignments = workflowPages.flatMap((section) => section.pages).find((item) => item.name === 'Training assignments (My climbs section)');
    expect(trainingAssignments?.to).toBe('/account/climbs');
    expect(trainingAssignments?.use).toMatch(/speaker or officer/);
    expect(trainingAssignments?.data).toMatch(/do not create.*enrolment or a payment/i);
  });

  it('opens the workflow to officers and MMS members, not guests (owner 2026-12-21)', async () => {
    account.role = 'member';
    account.membership = { accountType: 'member' };
    account.groups = [];
    const member = renderAt('/admin/workflow');
    expect(await screen.findByRole('navigation', { name: 'Workflow topics' }, wait)).toBeInTheDocument();
    member.unmount();
    account.membership = { accountType: 'guest' };
    renderAt('/admin/workflow');
    expect(await screen.findByText(/this page is for MMS members/, {}, wait)).toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: 'Workflow topics' })).not.toBeInTheDocument();
  });

  it('shows members their own topics first, officer topics on request', async () => {
    account.role = 'member';
    account.membership = { accountType: 'member' };
    account.groups = [];
    renderAt('/admin/workflow');
    const topics = within(await screen.findByRole('navigation', { name: 'Workflow topics' }, wait));
    expect(topics.queryByRole('button', { name: 'Operations' })).not.toBeInTheDocument();
    fireEvent.click(topics.getByRole('button', { name: 'Show officer topics' }));
    expect(topics.getByRole('button', { name: 'Operations' })).toBeInTheDocument();
  });

  it('opens a searched step inside its workflow', async () => {
    renderAt('/admin/workflow');
    fireEvent.change(await screen.findByRole('searchbox', { name: 'Search steps and pages' }, wait), { target: { value: 'officer confirms the place' } });
    fireEvent.click(within(screen.getByRole('region', { name: 'Search results' })).getByRole('button', { name: /Officer confirms the place/ }));
    expect(screen.getByRole('region', { name: 'Open Climb registration outcomes' })).toBeVisible();
    expect(screen.getByRole('button', { name: /Back to Open Climb lifecycle/ })).toBeVisible();
    expect(screen.queryByRole('region', { name: 'Search results' })).not.toBeInTheDocument();
    expect(document.activeElement).toHaveTextContent('Officer confirms the place');
    fireEvent.click(screen.getByRole('button', { name: /Back to Open Climb lifecycle/ }));
    expect(document.activeElement?.tagName).toBe('H3'); // the step they came from
  });

  it('on a phone shows the steps first and the diagram on request', async () => {
    vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('max-width'), addEventListener() {}, removeEventListener() {} }));
    renderAt('/admin/workflow');
    const show = await screen.findByRole('button', { name: 'Show diagram' }, wait);
    expect(screen.getByText('Read every step').closest('details')).toHaveAttribute('open');
    fireEvent.click(show);
    expect(screen.getByRole('checkbox', { name: 'Animate arrows' })).toBeVisible();
    vi.unstubAllGlobals();
  });

  it('connects registration and field work to both required Open Climb reports', async () => {
    renderAt('/admin/workflow');
    const topics = await screen.findByRole('navigation', { name: 'Workflow topics' }, wait);
    fireEvent.click(within(topics).getByRole('button', { name: 'Climbs' }));
    const lifecycle = within(screen.getByRole('region', { name: 'Open Climb lifecycle' }));
    fireEvent.click(lifecycle.getByText('Read every step'));

    expect(lifecycle.getByText(/Postponed \/ cancelled: Postpone or cancel the climb/)).toBeVisible();
    expect(lifecycle.getByText('Availability: Review capacity and status · Receipts: Verify payments')).toBeVisible();
    expect(lifecycle.getByText('Activity: Prepare the post-climb report · Money: Prepare the financial report')).toBeVisible();
    expect(lifecycle.getByText(/check in each person on paper; the site does not save attendance/)).toBeVisible();
    expect(lifecycle.getByText(/Mark confirmed registration-level no-shows/)).toBeVisible();
    expect(lifecycle.getAllByText('Send both reports and hand over funds', { selector: 'p' })).toHaveLength(2);
    expect(lifecycle.getByText(/ExeCom approves it or requests corrections/)).not.toHaveTextContent('Planned');
  });

  it('drills into a registration branch and returns to the selected lifecycle stage', async () => {
    renderAt('/admin/workflow');
    const topics = await screen.findByRole('navigation', { name: 'Workflow topics' }, wait);
    fireEvent.click(within(topics).getByRole('button', { name: 'Climbs' }));
    fireEvent.click(screen.getByText('Read every step'));

    const lifecycle = within(screen.getByRole('region', { name: 'Open Climb lifecycle' }));
    const registration = lifecycle.getByRole('heading', { name: 'Register a party and submit requirements' }).closest('li');
    if (!registration) throw new Error('Registration step is not in the walkthrough list.');
    fireEvent.click(within(registration).getByRole('button', { name: 'View detailed steps: Open Climb registration outcomes' }));
    expect(await screen.findByRole('heading', { name: 'Open Climb registration outcomes' })).toBeVisible();
    expect(screen.getByRole('button', { name: /Back to Open Climb lifecycle.*Register a party/ })).toBeVisible();
    fireEvent.click(screen.getByText('Read every step'));
    const details = within(screen.getByRole('region', { name: 'Open Climb registration outcomes' }));
    expect(details.getByText(/Online registration disabled: Online registration is disabled/)).toBeVisible();
    expect(details.getByText(/Climb is not Open: The climb is not open for registration/)).toBeVisible();
    expect(details.getByText(/Registration check failed: The site could not check existing registrations/)).toBeVisible();
    expect(details.getByText(/Registration already exists: This account already has a registration/)).toBeVisible();
    expect(details.getByText(/Officer records an offline joiner: Record someone who joined offline/)).toBeVisible();
    expect(details.getByText(/Capacity full: A place is waitlisted/)).toBeVisible();
    expect(details.getByText(/Seat opens \/ promotion: Registration received as pending/)).toBeVisible();
    expect(details.getByText(/Officer confirms: Officer confirms the place/)).toBeVisible();
    expect(details.getByText(/Participant cancels \/ officer cancels or rejects: Cancel or resolve a cancelled\/rejected registration/)).toBeVisible();
    expect(details.getAllByText(/Participant cancels before the climb ends: Cancel or resolve a cancelled\/rejected registration/)).toHaveLength(2);
    expect(details.getByText(/Payment is a separate path from seat status/)).toBeVisible();

    fireEvent.click(screen.getByRole('button', { name: /Back to Open Climb lifecycle/ }));
    expect(screen.getByRole('region', { name: 'Open Climb lifecycle' })).toBeVisible();
    expect(screen.getAllByRole('heading', { name: 'Register a party and submit requirements' })).toHaveLength(2);
  });

  it('shows the BMCM journey in order without treating attendance or oath-taking as an automatic membership update', async () => {
    renderAt('/admin/workflow');
    const topics = await screen.findByRole('navigation', { name: 'Workflow topics' }, wait);
    fireEvent.click(within(topics).getByRole('button', { name: 'Training' }));
    const journey = within(screen.getByRole('region', { name: 'BMCM to full membership' }));
    fireEvent.click(journey.getByText('Read every step'));

    const milestones = [
      'Register for BMCM', 'Pay the registration fee', 'Join training sessions', 'Complete required sessions',
      'Get inducted', 'Take the oath', 'Become a full-fledged member',
    ];
    expect(journey.getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent)).toEqual(milestones);
    for (const next of milestones.slice(1)) {
      expect(journey.getByText(next, { selector: 'p' })).toHaveTextContent(`Next: ${next}`);
    }
    expect(journey.getByText(/not automatically change Membership stage/)).toBeVisible();
    expect(journey.getByRole('link', { name: 'User accounts' })).toHaveAttribute('href', '/admin/users');
  });

  it('explains the BMCM self-registration gate and the TCom-confirmed applicant route', async () => {
    renderAt('/admin/workflow');
    const topics = await screen.findByRole('navigation', { name: 'Workflow topics' }, wait);
    fireEvent.click(within(topics).getByRole('button', { name: 'Training' }));
    fireEvent.change(screen.getByRole('combobox', { name: 'Diagram' }), { target: { value: 'bmcm-membership' } });
    fireEvent.click(screen.getByText('Read every step'));

    const journey = within(screen.getByRole('region', { name: 'BMCM to full membership' }));
    const registration = journey.getByRole('heading', { name: 'Register for BMCM' }).closest('li');
    if (!registration) throw new Error('BMCM registration step is not in the walkthrough list.');
    fireEvent.click(within(registration).getByRole('button', { name: 'View detailed steps: BMCM batch enrolment access' }));
    fireEvent.click(screen.getByText('Read every step'));

    const enrolment = within(screen.getByRole('region', { name: 'BMCM batch enrolment access' }));
    expect(enrolment.getByText(/The current site blocks self-registration when the account is not marked Member/)).toBeVisible();
    expect(enrolment.getByText(/that record action is not proof of BMCM admission/)).toBeVisible();
    expect(enrolment.getByText(/TCom directs an officer-assisted path: Confirm your batch enrolment with TCom/)).toBeVisible();
  });

  it('routes postponed and cancelled climbs to officer-confirmed reporting requirements', async () => {
    renderAt('/admin/workflow');
    const topics = await screen.findByRole('navigation', { name: 'Workflow topics' }, wait);
    fireEvent.click(within(topics).getByRole('button', { name: 'Climbs' }));
    const lifecycle = within(screen.getByRole('region', { name: 'Open Climb lifecycle' }));
    fireEvent.click(lifecycle.getByText('Read every step'));
    const report = lifecycle.getByRole('heading', { name: 'Prepare the post-climb report' }).closest('li');
    if (!report) throw new Error('Open Climb report step is not in the walkthrough list.');
    fireEvent.click(within(report).getByRole('button', { name: 'View detailed steps: Open Climb reports and ExeCom handover' }));
    fireEvent.click(screen.getByText('Read every step'));

    const closeout = within(screen.getByRole('region', { name: 'Open Climb reports and ExeCom handover' }));
    expect(closeout.getByText(/Postponed \/ cancelled: The climb was postponed or cancelled/)).toBeVisible();
    expect(closeout.getByText(/no separate site workflow or policy for these exceptions is defined here/)).toBeVisible();
    expect(closeout.getByText(/Subtract refunds, actual expenses and collected MMS income from verified collections/)).toBeVisible();
    expect(closeout.getByText(/Unpaid expected MMS income does not reduce the handover/)).toBeVisible();
  });

  it('lets admins explore training money and distinguishes planned reviews from site features', async () => {
    renderAt('/admin/workflow');
    const topics = await screen.findByRole('navigation', { name: 'Workflow topics' }, wait);
    fireEvent.click(within(topics).getByRole('button', { name: 'Training' }));
    fireEvent.change(screen.getByRole('combobox', { name: 'Diagram' }), { target: { value: 'training' } });
    fireEvent.click(screen.getByText('Read every step'));
    const training = within(screen.getByRole('region', { name: 'Training sessions and climbs' }));
    expect(training.getByText('Calendar session: Create the calendar session · Climb registration: Create a Training Climb')).toBeVisible();
    expect(training.getByText(/session title to its fee and expense tags/)).toBeVisible();
    expect(training.getByText(/A guest with sign-in alone cannot self-register/)).toBeVisible();
    expect(training.getAllByText('TCom audits the training', { selector: 'p' })).toHaveLength(2);
    expect(training.getByText('Program findings: ExeCom reviews the program overall')).toBeVisible();
    fireEvent.click(within(topics).getByRole('button', { name: 'Finance & reports' }));
    fireEvent.change(screen.getByRole('combobox', { name: 'Diagram' }), { target: { value: 'reports' } });
    fireEvent.click(screen.getByText('Read every step'));
    const reports = within(screen.getByRole('region', { name: 'Reports and audits' }));
    expect(reports.getByText(/Activity report missing: Prepare the post-climb report/)).toBeVisible();
    expect(reports.getByText(/Financial report or handover missing: Reconcile and hand over funds/)).toBeVisible();
    expect(screen.getByText(/ExeCom reviews Open Climbs/)).toBeInTheDocument();
    expect(screen.getByText(/TCom reviews trainings and Training Climbs/)).toBeInTheDocument();
    expect(screen.getByText(/ExeCom reviews all MMS programs, overall training, finances and events/)).toBeInTheDocument();
    expect(screen.getByText(/Hand over only the remainder after all three deductions/)).toBeInTheDocument();
    expect(reports.getByText(/implemented locally but not released; use the agreed off-site process/)).toBeInTheDocument();
  });

  it('shows officers which climb preparations happen outside the site and where to record the results', async () => {
    renderAt('/admin/workflow');
    const topics = await screen.findByRole('navigation', { name: 'Workflow topics' }, wait);
    expect(within(topics).getAllByRole('button')).toHaveLength(7);
    fireEvent.click(within(topics).getByRole('button', { name: 'Climbs' }));
    fireEvent.change(screen.getByRole('combobox', { name: 'Diagram' }), { target: { value: 'climb-preparation' } });
    fireEvent.click(screen.getByText('Read every step'));

    const prep = screen.getByRole('region', { name: 'Climb preparation' });
    expect(within(prep).getByText('Logistics officer')).toBeInTheDocument();
    expect(within(prep).getByText(/Confirm access and permit requirements directly with the LGU/)).toBeInTheDocument();
    expect(within(prep).getByText(/Suggest saved contacts from earlier climbs/)).toHaveTextContent('Automated by the site');
    expect(within(prep).getByText(/Add a suggested contact or save an updated one in Contacts/)).toHaveTextContent('Reflect on the site');
    expect(within(prep).getByRole('heading', { name: 'Estimate expenses and set fees' })).toBeInTheDocument();
    expect(within(prep).getByRole('link', { name: 'Climbs admin' })).toHaveAttribute('href', '/admin');
    expect(within(prep).getByText(/share only the required fields/)).toBeInTheDocument();
    expect(within(prep).getByText(/mark each person present on paper, including guests/i)).toBeInTheDocument();
    expect(within(prep).getByText(/verify the printed headcount, including named guests/i)).toBeInTheDocument();
    fireEvent.change(screen.getByRole('combobox', { name: 'Diagram' }), { target: { value: 'open-climbs' } });
    expect(screen.getByRole('region', { name: 'Open Climb lifecycle' })).toBeVisible();
    expect(screen.queryByRole('region', { name: 'Climb preparation' })).not.toBeInTheDocument();
  });

  it('shows how committee discussions turn into tracked actions', async () => {
    renderAt('/admin/workflow');
    const topics = await screen.findByRole('navigation', { name: 'Workflow topics' }, wait);
    fireEvent.click(within(topics).getByRole('button', { name: 'Operations' }));
    fireEvent.change(screen.getByRole('combobox', { name: 'Diagram' }), { target: { value: 'committee-discussions' } });
    fireEvent.click(screen.getByText('Read every step'));

    const committee = screen.getByRole('region', { name: 'Committee discussions' });
    expect(within(committee).getByText(/Discuss priorities, options and handoffs in the committee meeting/)).toHaveTextContent('Manual outside the site');
    expect(within(committee).getByText(/Use the appropriate private chat room/)).toHaveTextContent('Manual in the site');
    expect(within(committee).getByText(/Record the agreed action as a task/)).toHaveTextContent('Reflect on the site');
    expect(within(committee).getByRole('link', { name: 'Tasksboard' })).toHaveAttribute('href', '/admin/tasks');
    expect(within(committee).getByText(/Notify the new owner in the bell/)).toHaveTextContent('Automated by the site');
  });

  it('shows merchandise receipt review, correction, and cancellation as separate outcomes', async () => {
    renderAt('/admin/workflow');
    const topics = await screen.findByRole('navigation', { name: 'Workflow topics' }, wait);
    fireEvent.click(within(topics).getByRole('button', { name: 'Finance & reports' }));
    fireEvent.change(screen.getByRole('combobox', { name: 'Diagram' }), { target: { value: 'merchandise' } });
    fireEvent.click(screen.getByText('Read every step'));

    const merchandise = within(screen.getByRole('region', { name: 'Merchandise' }));
    expect(merchandise.getByText(/If you do not want the order, cancel it before uploading payment proof/)).toBeVisible();
    expect(merchandise.getByText(/Cancel before proof: Cancel before receipt submission/)).toBeVisible();
    expect(merchandise.getByText(/Check My orders for the reviewer’s reason and submit the corrected receipt/)).toBeVisible();
    expect(merchandise.getByText(/Rejected: Correct rejected proof · Verified: Prepare fulfilment/)).toBeVisible();
  });
});
