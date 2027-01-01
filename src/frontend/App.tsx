import { Suspense, lazy, useEffect, type ReactNode } from 'react';
import { watchTableLabels } from './lib/tableLabels';
import { Navigate, Route, Routes } from 'react-router-dom';
import Footer from './components/Footer';
import BottomNav from './components/BottomNav';
import ChatDockHost from './components/ChatDockHost';
import ReadRetry from './components/ReadRetry';
import Nav from './components/Nav';
import NotificationsHost from './components/NotificationsHost';
import DuplicateAccountHost from './components/DuplicateAccountHost';
import RouteErrorBoundary from './components/RouteErrorBoundary';
import { lazyPage, preloadPages } from './components/lazyPage';
import ScrollManager from './components/ScrollManager';
import RouteFocus from './components/RouteFocus';
import SkipLink from './components/SkipLink';
import PageViews from './components/PageViews';
import Faq from './components/Faq';
import Journey from './components/Journey';
import HowToJoin from './components/HowToJoin';
import OpenClimbs from './components/OpenClimbs';
import RelatedPages from './components/RelatedPages';
import HomePage from './pages/HomePage';
import ProgramPage from './pages/ProgramPage';
import SectionPage from './pages/SectionPage';
import { bmcPage, openClimbsPage, outreachPage, sartPage } from './data/pages';
import ParamRedirect from './components/ParamRedirect';
import { legacyRedirects, sectionPath, sitemap, subpagePath } from './data/sitemap';

// Account + admin load Firebase; split out so public pages never download it.
const SignInPage = lazy(() => import('./pages/SignInPage'));
const AdminPage = lazy(() => import('./pages/AdminPage'));
const AdminSiteContentPage = lazy(() => import('./pages/AdminSiteContentPage'));
// Climb pages: own chunk (share + story image) so the first load stays in budget.
const ClimbPage = lazy(() => import('./pages/ClimbPage'));
const RegisterPage = lazy(() => import('./pages/RegisterPage'));
const MyClimbsPage = lazy(() => import('./pages/MyClimbsPage'));
const MerchPage = lazy(() => import('./pages/MerchPage'));
const MerchList = lazy(() => import('./components/merch/MerchList'));
const MyOrdersPage = lazy(() => import('./pages/MyOrdersPage'));
const AdminMerchPage = lazy(() => import('./pages/AdminMerchPage'));
const WaiverPrintPage = lazy(() => import('./pages/WaiverPrintPage'));
const AdminClimbPage = lazy(() => import('./pages/AdminClimbPage'));
const AdminCloseoutsPage = lazy(() => import('./pages/AdminCloseoutsPage'));
const CloseoutPrintPage = lazy(() => import('./pages/CloseoutPrintPage'));
const ClimbDaySheetPage = lazy(() => import('./pages/ClimbDaySheetPage'));
const PrivacyPage = lazy(() => import('./pages/PrivacyPage'));
const GuidePage = lazy(() => import('./pages/GuidePage'));
const HelpPage = lazy(() => import('./pages/HelpPage'));
const AdminHelpPage = lazy(() => import('./pages/AdminHelpPage'));
const MyDetailsPage = lazy(() => import('./pages/MyDetailsPage'));
const MyActivitiesPage = lazy(() => import('./pages/MyActivitiesPage'));
const SportfestBoard = lazy(() => import('./components/SportfestBoard'));
const ContactUs = lazy(() => import('./components/ContactUs'));
const ClimbContactsDirectory = lazy(() => import('./components/ClimbContactsDirectory'));
const MemberLeaderboards = lazy(() => import('./components/MemberLeaderboards'));
const LeaderboardTeaser = lazy(() => import('./components/LeaderboardTeaser'));
const AdminSportfestPage = lazy(() => import('./pages/AdminSportfestPage'));
const ContentEntriesPage = lazy(() => import('./pages/ContentEntriesPage'));
const ChatPage = lazy(() => import('./pages/ChatPage'));
const FinancePage = lazy(() => import('./pages/FinancePage'));
const GearPage = lazy(() => import('./pages/GearPage'));
const WhatsNewPage = lazy(() => import('./pages/WhatsNewPage'));
const AdminRegistrationsPage = lazy(() => import('./pages/AdminRegistrationsPage'));
const AdminAuditPage = lazy(() => import('./pages/AdminAuditPage'));
const AdminInsightsPage = lazy(() => import('./pages/AdminInsightsPage'));
const AdminSitemapPage = lazy(() => import('./pages/AdminSitemapPage'));
const AdminWorkflowPage = lazy(() => import('./pages/AdminWorkflowPage'));
const AdminUsersPage = lazy(() => import('./pages/AdminUsersPage'));
const AdminMembersPage = lazy(() => import('./pages/AdminMembersPage'));
const AdminTreasurerPage = lazy(() => import('./pages/AdminTreasurerPage'));
const AdminTasksPage = lazy(() => import('./pages/AdminTasksPage'));
const AdminCommitteesPage = lazy(() => import('./pages/AdminCommitteesPage'));
const loading = <main className="section"><div className="shell"><p>Loading…</p></div></main>;
// Sub-page text, the search index and photo credits are big and per-page: load them on demand (initialJs budget).
const SubPage = lazyPage(() => import('./pages/SubPage'));
const About = lazyPage(() => import('./components/About'));
const SearchPage = lazyPage(() => import('./pages/SearchPage'));
const CreditsPage = lazyPage(() => import('./pages/CreditsPage'));
const NotFoundPage = lazyPage(() => import('./pages/NotFoundPage'));
const TrainingPage = lazyPage(() => import('./pages/TrainingPage'));
const TrainingSessions = lazyPage(() => import('./components/TrainingSessions'));
const TrainingClimbs = lazyPage(() => import('./components/TrainingClimbs'));
const EventPage = lazyPage(() => import('./pages/EventPage'));
const TraineeTrackerPage = lazyPage(() => import('./pages/TraineeTrackerPage'));
const AnnouncementsPage = lazyPage(() => import('./pages/AnnouncementsPage'));
const SurveysPage = lazyPage(() => import('./pages/SurveysPage'));
const Gallery = lazyPage(() => import('./components/Gallery'));
const Videos = lazyPage(() => import('./components/Videos'));
const Passport = lazyPage(() => import('./components/Passport'));
const InquiryForm = lazyPage(() => import('./components/InquiryForm'));
const JoinPaths = lazyPage(() => import('./components/JoinPaths'));
const GuestGuide = lazyPage(() => import('./components/GuestGuide'));
const ClimbFinder = lazyPage(() => import('./components/ClimbFinder'));

// Subpages with their own full page layout.
const programExtras: Record<string, ReactNode> = {
  '/activities/open-climbs': <><Suspense fallback={null}><ClimbFinder /></Suspense><OpenClimbs /></>,
  '/training/bmcm': <Suspense fallback={null}><TrainingSessions course="bmcm" season="BMC" /><TrainingClimbs /></Suspense>,
};
const fullPages: Record<string, ReactNode> = {
  ...Object.fromEntries([bmcPage, openClimbsPage, outreachPage, sartPage].map((p) => [p.path, <ProgramPage key={p.path} page={p}>{programExtras[p.path]}</ProgramPage>])),
  '/media/news': <Suspense fallback={loading}><AnnouncementsPage /></Suspense>,
};

// Existing sections reused at the top of a subpage; sample content follows from data/subpages.ts.
const pageBodies: Record<string, ReactNode> = {
  '/about/our-story': <About />,
  '/about/mission': <Journey />,
  '/activities/upcoming': <><OpenClimbs /><Suspense fallback={null}><LeaderboardTeaser /></Suspense></>,
  '/media/photos': <Gallery />,
  '/media/videos': <Videos />,
  '/membership/join': <><JoinPaths /><GuestGuide /><HowToJoin /><Faq /><InquiryForm /></>,
  '/membership/login': <Passport />,
  '/activities/merch': <Suspense fallback={<p role="status">Loading…</p>}><MerchList /></Suspense>,
  '/activities/sportfest': <Suspense fallback={<p role="status">Loading…</p>}><SportfestBoard /></Suspense>,
  '/about/contact': <Suspense fallback={<p role="status">Loading…</p>}><ContactUs /></Suspense>,
  '/activities/contacts': <section className="section page-section"><div className="shell"><Suspense fallback={<p role="status">Loading…</p>}><ClimbContactsDirectory /></Suspense></div></section>,
  '/community/leaderboards': <Suspense fallback={<p role="status">Loading…</p>}><MemberLeaderboards /></Suspense>,
};

const SETTLED_MS = 3000;
interface Connection { saveData?: boolean; effectiveType?: string }
const slowConnection = () => {
  const c = (navigator as { connection?: Connection }).connection; // Chrome and Edge only; elsewhere: not slow
  return c?.saveData === true || /2g|3g/.test(c?.effectiveType ?? '');
};

// Once the first page has loaded with its photos, fetch the on-demand public pages so moving between them doesn't
// flash "Loading…". About 100 files, so not on slow or data-saving connections.
function usePrefetchPages() {
  useEffect(() => {
    if (slowConnection()) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const settle = () => { timer = setTimeout(() => void preloadPages().catch(() => undefined), SETTLED_MS); };
    if (document.readyState === 'complete') settle();
    else window.addEventListener('load', settle, { once: true });
    return () => { window.removeEventListener('load', settle); clearTimeout(timer); };
  }, []);
}

export default function App() {
  usePrefetchPages();
  useEffect(() => watchTableLabels(), []);
  return (
    <>
      <SkipLink />
      <ScrollManager />
      <RouteFocus />
      <PageViews />
      {/* Rendered at the root so the fixed nav sits above every page section. */}
      <Nav />
      <ReadRetry />
      <Routes>
        <Route path="/" element={<HomePage />} />
        {sitemap.map((section) => (
          <Route key={section.slug} path={sectionPath(section)} element={<SectionPage section={section} />} />
        ))}
        {sitemap.flatMap((section) =>
          section.pages.map((page) => {
            const path = subpagePath(section, page);
            const body = fullPages[path] ?? (section.slug === 'training' && <Suspense fallback={loading}><TrainingPage path={path} /></Suspense>);
            const element = body
              ? <>{body}<RelatedPages section={section} page={page} /></>
              : <Suspense fallback={loading}><SubPage section={section} page={page}>{pageBodies[path]}</SubPage></Suspense>;
            return <Route key={path} path={path} element={element} />;
          }),
        )}
        {Object.entries(legacyRedirects).map(([from, to]) => (
          <Route key={from} path={from} element={<Navigate to={to} replace />} />
        ))}
        <Route path="/surveys" element={<Suspense fallback={loading}><SurveysPage /></Suspense>} />
        <Route path="/search" element={<Suspense fallback={loading}><SearchPage /></Suspense>} />
        <Route path="/credits" element={<Suspense fallback={loading}><CreditsPage /></Suspense>} />
        <Route path="/activities/open-climbs/guide" element={<RouteErrorBoundary key="guide"><Suspense fallback={loading}><GuidePage /></Suspense></RouteErrorBoundary>} />
        <Route path="/admin/help" element={<RouteErrorBoundary key="admin-help"><Suspense fallback={loading}><AdminHelpPage /></Suspense></RouteErrorBoundary>} />
        <Route path="/account/details" element={<RouteErrorBoundary key="my-details"><Suspense fallback={loading}><MyDetailsPage /></Suspense></RouteErrorBoundary>} />
        <Route path="/account/activities" element={<RouteErrorBoundary key="my-activities"><Suspense fallback={loading}><MyActivitiesPage /></Suspense></RouteErrorBoundary>} />
        <Route path="/content" element={<RouteErrorBoundary key="content"><Suspense fallback={loading}><ContentEntriesPage /></Suspense></RouteErrorBoundary>} />
        <Route path="/chat" element={<RouteErrorBoundary key="chat"><Suspense fallback={loading}><ChatPage /></Suspense></RouteErrorBoundary>} />
        <Route path="/finance" element={<RouteErrorBoundary key="finance"><Suspense fallback={loading}><FinancePage /></Suspense></RouteErrorBoundary>} />
        <Route path="/gear" element={<RouteErrorBoundary key="gear"><Suspense fallback={loading}><GearPage /></Suspense></RouteErrorBoundary>} />
        <Route path="/account/whats-new" element={<RouteErrorBoundary key="whats-new"><Suspense fallback={loading}><WhatsNewPage /></Suspense></RouteErrorBoundary>} />
        <Route path="/help" element={<RouteErrorBoundary key="help"><Suspense fallback={loading}><HelpPage /></Suspense></RouteErrorBoundary>} />
        <Route path="/privacy" element={<RouteErrorBoundary key="privacy"><Suspense fallback={loading}><PrivacyPage /></Suspense></RouteErrorBoundary>} />
        {/* Legacy paths keep older notification and account links working on this site. */}
        <Route path="/login" element={<Navigate to="/account/sign-in" replace />} />
        <Route path="/my-registrations" element={<Navigate to="/account/climbs" replace />} />
        <Route path="/event/:id" element={<ParamRedirect to="/climbs/:id" />} />
        {/* Officer tools moved out of /account (owner ask 2026-12-02); old links and bell notices still land. */}
        <Route path="/account" element={<ParamRedirect to="/account/details" />} />
        <Route path="/join" element={<ParamRedirect to="/membership/join" />} />
        <Route path="/account/tasks" element={<ParamRedirect to="/admin/tasks" />} />
        <Route path="/tasks" element={<ParamRedirect to="/admin/tasks" />} />
        <Route path="/account/chat" element={<ParamRedirect to="/chat" />} />
        <Route path="/account/content" element={<ParamRedirect to="/content" />} />
        <Route path="/feedback/:id" element={<Navigate to="/account/climbs" replace />} />
        <Route path="/waiver/:regId" element={<ParamRedirect to="/account/climbs/:regId/waiver" />} />
        <Route path="/account/sign-in" element={<RouteErrorBoundary key="sign-in"><Suspense fallback={loading}><SignInPage /></Suspense></RouteErrorBoundary>} />
        <Route path="/climbs/:id/register" element={<RouteErrorBoundary key="register"><Suspense fallback={loading}><RegisterPage /></Suspense></RouteErrorBoundary>} />
        <Route path="/training/trainees" element={<RouteErrorBoundary key="trainees"><Suspense fallback={loading}><TraineeTrackerPage /></Suspense></RouteErrorBoundary>} />
        <Route path="/events/:id" element={<RouteErrorBoundary key="event"><Suspense fallback={loading}><EventPage /></Suspense></RouteErrorBoundary>} />
        <Route path="/training/sessions/:id" element={<ParamRedirect to="/events/:id" />} />
        <Route path="/climbs/:id" element={<RouteErrorBoundary key="climb"><Suspense fallback={loading}><ClimbPage /></Suspense></RouteErrorBoundary>} />
        <Route path="/account/climbs/:regId/waiver" element={<RouteErrorBoundary key="waiver"><Suspense fallback={loading}><WaiverPrintPage /></Suspense></RouteErrorBoundary>} />
        <Route path="/merch/:id" element={<RouteErrorBoundary key="merch"><Suspense fallback={loading}><MerchPage /></Suspense></RouteErrorBoundary>} />
        <Route path="/account/orders" element={<RouteErrorBoundary key="my-orders"><Suspense fallback={loading}><MyOrdersPage /></Suspense></RouteErrorBoundary>} />
        <Route path="/admin/merch/:id" element={<RouteErrorBoundary key="admin-merch"><Suspense fallback={loading}><AdminMerchPage /></Suspense></RouteErrorBoundary>} />
        <Route path="/account/climbs" element={<RouteErrorBoundary key="my-climbs"><Suspense fallback={loading}><MyClimbsPage /></Suspense></RouteErrorBoundary>} />
        <Route path="/admin/insights" element={<RouteErrorBoundary key="admin-insights"><Suspense fallback={loading}><AdminInsightsPage /></Suspense></RouteErrorBoundary>} />
        <Route path="/admin/sportfest" element={<RouteErrorBoundary key="admin-sportfest"><Suspense fallback={loading}><AdminSportfestPage /></Suspense></RouteErrorBoundary>} />
        <Route path="/admin/site-content" element={<RouteErrorBoundary key="admin-site-content"><Suspense fallback={loading}><AdminSiteContentPage /></Suspense></RouteErrorBoundary>} />
        <Route path="/admin/sitemap" element={<RouteErrorBoundary key="admin-sitemap"><Suspense fallback={loading}><AdminSitemapPage /></Suspense></RouteErrorBoundary>} />
        <Route path="/admin/workflow" element={<RouteErrorBoundary key="admin-workflow"><Suspense fallback={loading}><AdminWorkflowPage /></Suspense></RouteErrorBoundary>} />
        <Route path="/admin/audit" element={<RouteErrorBoundary key="admin-audit"><Suspense fallback={loading}><AdminAuditPage /></Suspense></RouteErrorBoundary>} />
        <Route path="/admin/members/:uid?" element={<RouteErrorBoundary key="admin-members"><Suspense fallback={loading}><AdminMembersPage /></Suspense></RouteErrorBoundary>} />
        <Route path="/admin/users" element={<RouteErrorBoundary key="admin-users"><Suspense fallback={loading}><AdminUsersPage /></Suspense></RouteErrorBoundary>} />
        <Route path="/admin/committees" element={<RouteErrorBoundary key="admin-committees"><Suspense fallback={loading}><AdminCommitteesPage /></Suspense></RouteErrorBoundary>} />
        <Route path="/admin/tasks" element={<RouteErrorBoundary key="admin-tasks"><Suspense fallback={loading}><AdminTasksPage /></Suspense></RouteErrorBoundary>} />
        <Route path="/admin/treasurer" element={<RouteErrorBoundary key="admin-treasurer"><Suspense fallback={loading}><AdminTreasurerPage /></Suspense></RouteErrorBoundary>} />
        <Route path="/admin/contacts" element={<Navigate to="/activities/contacts" replace />} />
        <Route path="/admin/registrations" element={<RouteErrorBoundary key="admin-regs"><Suspense fallback={loading}><AdminRegistrationsPage /></Suspense></RouteErrorBoundary>} />
        <Route path="/admin/closeouts" element={<RouteErrorBoundary key="admin-closeouts"><Suspense fallback={loading}><AdminCloseoutsPage /></Suspense></RouteErrorBoundary>} />
        <Route path="/admin/closeouts/:climbId/print" element={<RouteErrorBoundary key="closeout-print"><Suspense fallback={loading}><CloseoutPrintPage /></Suspense></RouteErrorBoundary>} />
        <Route path="/admin/climbs" element={<Navigate to="/admin" replace />} />
        <Route path="/admin/climbs/:id/sheet" element={<RouteErrorBoundary key="day-sheet"><Suspense fallback={loading}><ClimbDaySheetPage /></Suspense></RouteErrorBoundary>} />
        <Route path="/admin/climbs/:id" element={<RouteErrorBoundary key="admin-climb"><Suspense fallback={loading}><AdminClimbPage /></Suspense></RouteErrorBoundary>} />
        <Route path="/admin" element={<RouteErrorBoundary key="admin"><Suspense fallback={loading}><AdminPage /></Suspense></RouteErrorBoundary>} />
        <Route path="*" element={<RouteErrorBoundary key="not-found"><Suspense fallback={loading}><NotFoundPage /></Suspense></RouteErrorBoundary>} />
      </Routes>
      <Footer />
      <NotificationsHost />
      <DuplicateAccountHost />
      <ChatDockHost />
      <BottomNav />
    </>
  );
}
