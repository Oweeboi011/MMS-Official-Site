export interface NavLink {
  label: string;
  href: string;
}

export interface Stat {
  value: string;
  label: string;
}

export interface JourneyStep {
  tag: string;
  title: string;
  description: string;
}

export type Difficulty = 'Easy' | 'Moderate' | 'Advanced' | 'Not yet rated';

export interface OpenClimb {
  day: string;
  month: string;
  dates: string;
  title: string;
  location: string;
  difficulty: Difficulty;
  elevation?: string;
  distance?: string; // round trip, e.g. "12 km"
  type: 'Major' | 'Minor' | 'Special' | 'Training'; // Training: BMCM, MMS members only, listed on /training/bmcm
  status: 'Open' | 'Closed';
}

export interface Officer {
  role: string;
  name: string;
  photo?: string;
  batch?: string;
  uid?: string; // linked account (admins link it)
}

export interface Faq {
  q: string;
  a: string;
}

export interface Photo {
  src: string;
  alt: string;
}

// Placeholder contact details — replace before launch.
export const socials: NavLink[] = [
  { label: 'Facebook', href: 'https://facebook.com/' },
  { label: 'Instagram', href: 'https://instagram.com/' },
];

export const officers: Officer[] = [
  { role: 'President', name: 'Admer Dablio' },
  { role: 'Vice President', name: 'Kenneth Esguerra' },
  { role: 'Secretary', name: 'Daniella Ruanes' },
  { role: 'Treasurer', name: 'Elizabeth Villacino' },
  { role: 'PRO', name: 'Raven Arguelles' },
];

// A guest's path to their first climb (Join MMS page); admins replace it in Site settings → Guest steps.
export const guestSteps: JourneyStep[] = [
  { tag: '01', title: 'Create a free account', description: 'Sign in with Google or your email. No membership or fee needed.' },
  { tag: '02', title: 'Complete your profile', description: 'Add your name, mobile and emergency contact so climb leaders can reach you and your family.' },
  { tag: '03', title: 'Pick an open climb', description: 'Open climbs welcome guests. Check the difficulty, itinerary, fees and what to bring, then register.' },
  { tag: '04', title: 'Pay and upload your receipt', description: 'Pay the MMS GCash shown on the climb, then upload the receipt in My climbs. Officers confirm your slot.' },
  { tag: '05', title: 'Climb with us', description: 'Meet the group at the jump-off and follow your team leader. Enjoyed it? Ask us about membership.' },
];

export const joinSteps: JourneyStep[] = [
  { tag: '01', title: 'Join an open climb', description: 'Climb with us as a guest. No commitment, just the trail and the team.' },
  { tag: '02', title: 'Apply & orientation', description: 'Submit your application and attend the new-member orientation.' },
  { tag: '03', title: 'Basic Mountaineering Course', description: 'Complete BMC lectures and field sessions on safety, navigation, and LNT.' },
  { tag: '04', title: 'Graduation climb', description: 'Finish your graduation climb and get inducted. Once an MMS, forever an MMS.' },
];

export const faqs: Faq[] = [
  { q: 'Do I need to be a member to join an open climb?', a: 'No. Open climbs welcome guests. Register through the Open Climbs schedule and our team leaders will guide you.' },
  { q: 'I have never climbed before. Can I join?', a: 'Yes. Start with a climb marked beginner friendly or minor. Each climb lists its difficulty, distance, and elevation.' },
  { q: 'What do I need to bring?', a: 'Each climb has an itinerary with a gear list. Basics: backpack, water, trail food, rain gear, headlamp, and sturdy footwear.' },
  { q: 'How much does a climb cost?', a: 'Fees vary per climb and cover transport, permits, and guide fees. See each climb’s page for the breakdown.' },
  { q: 'Are there requirements for major climbs?', a: 'Major climbs may require a medical certificate, signed waiver, and permits. Requirements are listed per climb.' },
  { q: 'How do I become a member?', a: 'Join an open climb, apply, complete the Basic Mountaineering Course, and finish your graduation climb.' },
];

// Philippine mountain photos from Wikimedia Commons (see /credits) — swap in MMS climb photos later.
// MMS-owned Drive/Photos folder with every album. Empty = button hidden. See docs/solution-plan/SOLUTION-PLAN.md#media.
export const photoAlbumsUrl = '';

export const gallery: Photo[] = [
  { src: '/images/gallery-pulag-sunrise.webp', alt: 'Hikers watching the sunrise from the summit of Mt. Pulag, Benguet' },
  { src: '/images/gallery-lake-venado.webp', alt: 'Lake Venado on the slopes of Mt. Apo' },
  { src: '/images/gallery-batulao-ridge.webp', alt: 'Ridgeline of Mt. Batulao, Batangas' },
  { src: '/images/gallery-kibungan.webp', alt: 'Peaks above the pasture in Kibungan, Benguet' },
  { src: '/images/gallery-marami.webp', alt: 'Rock formation of Mt. Marami, Cavite' },
  { src: '/images/gallery-tarak.webp', alt: 'Campsite on Tarak Ridge, Mt. Mariveles, Bataan' },
  { src: '/images/gallery-pinatubo-crater.webp', alt: 'Turquoise crater lake of Mt. Pinatubo' },
  { src: '/images/gallery-arayat.webp', alt: 'Mt. Arayat rising above the plains of Pampanga' },
  { src: '/images/gallery-halcon.webp', alt: 'Morning view of Mt. Halcon, Oriental Mindoro' },
];

export const heroMeta: Stat[] = [
  { value: '1994', label: 'Established' },
  { value: 'PH', label: 'Home trails' },
  { value: 'LNT', label: 'Trail ethics' },
];

export const motto = 'Once an MMS, forever an MMS.';

export const tickerItems = ['Train with purpose', 'Climb responsibly', 'Lead with courage', 'Protect every trail', motto];

export const stats: Stat[] = [
  { value: '30+', label: 'Years of heritage' },
  { value: '04', label: 'Core pathways' },
  { value: '03', label: 'Island groups' },
  { value: '12K+', label: 'Members' },
];

export const journey: JourneyStep[] = [
  { tag: '01 / TRAIN', title: 'Training', description: 'Build field-ready skills through structured mountaineering education.' },
  { tag: '02 / EXPLORE', title: 'Open Climbs', description: 'Discover Philippine landscapes on community climbs open to members and guests.' },
  { tag: '03 / LEAD', title: 'Leadership', description: 'Develop sound judgment, teamwork, and responsibility on the trail.' },
  { tag: '04 / PROTECT', title: 'Conservation', description: 'Support trail care and responsible recreation in natural spaces.' },
];

// Upcoming open climbs (as of Oct 6, 2026).
export const openClimbs: OpenClimb[] = [
  { day: '10', month: 'Oct', dates: 'Oct 10–11', title: 'Mt. Marami', location: 'Maragondon, Cavite', difficulty: 'Moderate', elevation: '633m', type: 'Minor', status: 'Open' },
  { day: '24', month: 'Oct', dates: 'Oct 24–26', title: 'Kibungan Cross Country', location: 'Kibungan, Benguet', difficulty: 'Advanced', elevation: '2,110m', type: 'Major', status: 'Open' },
  { day: '07', month: 'Nov', dates: 'Nov 7–8', title: 'Mt. Timbak – Mt. Tabayoc', location: 'Twin hike · Kabayan, Benguet', difficulty: 'Not yet rated', type: 'Minor', status: 'Open' },
  { day: '20', month: 'Nov', dates: 'Nov 20–22', title: 'Mt. Pulag', location: 'Tawangan–Akiki Trail · Benguet', difficulty: 'Advanced', elevation: '2,922m', type: 'Major', status: 'Open' },
  { day: '28', month: 'Nov', dates: 'Nov 28–30', title: 'Bakun Trilogy', location: 'Bakun, Benguet', difficulty: 'Advanced', elevation: '2,087m', type: 'Major', status: 'Open' },
  { day: '29', month: 'Nov', dates: 'Nov 29 – Dec 2', title: 'Mt. Kinabalu', location: 'Kota Kinabalu, Sabah, Malaysia', difficulty: 'Not yet rated', type: 'Special', status: 'Closed' },
  { day: '12', month: 'Dec', dates: 'Dec 12–13', title: 'Nasugbu Trilogy', location: 'Nasugbu, Batangas', difficulty: 'Not yet rated', type: 'Minor', status: 'Open' },
];

export interface ExperienceOption {
  label: string;
  // Open climbs at these difficulties are suggested ('all' = every open climb).
  difficulties: readonly Difficulty[] | 'all';
  tip: string;
}

// Climb finder (L7). Proposed rules + copy: officers to confirm (open item 17).
export const climbFinder = {
  question: 'Have you hiked before?',
  none: 'No matching open climbs right now. Send us a message and we will suggest one.',
  options: [
    { label: 'Never, first time', difficulties: ['Easy', 'Moderate'], tip: 'Suggested: easy or moderate climbs.' },
    { label: 'A few times', difficulties: ['Easy', 'Moderate', 'Not yet rated'], tip: 'Suggested: easy and moderate climbs, plus climbs not yet rated (ask us about the trail).' },
    { label: 'Regularly', difficulties: 'all', tip: 'Suggested: every open climb, including advanced ones.' },
  ] satisfies ExperienceOption[],
};

// Optional site-wide banner; off since 2026-12-09 (main site). Admins can set one in /admin → Site settings.
export const previewNotice = '';

export const membershipEmail = 'membership@example.com';
export const contactName = 'Admer Dablio';
export const contactPhone = '+63 945 683 1874';

export interface Announcement {
  date: string;
  category: 'Climbs' | 'Training' | 'Outreach' | 'Organization' | 'SART';
  title: string;
  summary: string;
  link?: string; // a page on this site, e.g. /climbs/<id> (auto posts, ADR 0018)
}

export interface Survey {
  title: string;
  description: string;
  audience: 'Members' | 'Guests' | 'Everyone';
  // Omit for surveys that stay open.
  closes?: string;
  status: 'Open' | 'Closed';
  formUrl?: string; // omitted until the form exists ("Form coming soon")
}

// Placeholder announcements — newest first.
export const announcements: Announcement[] = [
  { date: 'Oct 6, 2026', category: 'Climbs', title: 'Mt. Marami open climb this weekend', summary: 'Final briefing on Thursday night. Guests, bring your signed waiver and settle fees before the cut-off.' },
  { date: 'Oct 1, 2026', category: 'Training', title: 'BMC batch registration now open', summary: 'Slots for the next Basic Mountaineering Course batch are open. Lectures start in November.' },
  { date: 'Sep 28, 2026', category: 'Climbs', title: 'Medical certificates due for Pulag and Kibungan', summary: 'Major climb participants must submit a medical certificate before the deadline to keep their slot.' },
  { date: 'Sep 23, 2026', category: 'Organization', title: 'Congratulations, Mt. Apo team!', summary: 'Our special climb to Mt. Apo is complete. Thank you to the team leaders and everyone who joined.' },
  { date: 'Sep 15, 2026', category: 'SART', title: 'SART first aid refresher', summary: 'Wilderness first aid and rope work drills for SART members and BMC graduates.' },
  { date: 'Sep 5, 2026', category: 'Outreach', title: 'School supply drive: call for donations', summary: 'Help us bring school supplies to a partner mountain community. Drop-off details to follow.' },
];

// Placeholder surveys; formUrl (e.g. Google Forms) goes in once a form exists.
export const surveys: Survey[] = [
  { title: 'Joiner experience survey', description: 'First climb with us or a seasoned hiker? Share your dos and don’ts, what put you off on past climbs, and what you want next.', audience: 'Everyone', status: 'Open' },
  { title: 'Post-climb feedback: Mt. Apo', description: 'Tell us how the climb went: logistics, team leaders, and what we can improve.', audience: 'Everyone', closes: 'Oct 15, 2026', status: 'Open' },
  { title: '2027 climb wishlist', description: 'Which mountains should be on next year’s open climb calendar?', audience: 'Everyone', closes: 'Oct 31, 2026', status: 'Open' },
  { title: 'BMC interest check', description: 'Planning to take the Basic Mountaineering Course? Help us schedule the next batch.', audience: 'Guests', closes: 'Nov 7, 2026', status: 'Open' },
  { title: 'Member satisfaction survey', description: 'Annual survey on organization activities, programs, and member experience.', audience: 'Members', closes: 'Sep 30, 2026', status: 'Closed' },
];

export interface Video {
  title: string;
  place: string;
  src: string;
  poster: string;
  // Sample videos carry full licence links; videos from the database carry one free-text credit line.
  credit?: { author: string; license: string; licenseUrl: string; source: string };
  creditText?: string;
}

// Hotlinked from Wikimedia Commons (480p transcode) — swap in MMS climb videos later.
export const videos: Video[] = [
  {
    title: 'Mt. Pinatubo from above',
    place: 'Mt. Pinatubo, Zambales–Tarlac–Pampanga',
    src: 'https://upload.wikimedia.org/wikipedia/commons/transcoded/0/07/The_Mount_Pinatubo_today%21_Drone_footage.webm/The_Mount_Pinatubo_today%21_Drone_footage.webm.480p.vp9.webm',
    poster: '/images/section-explore.webp',
    credit: {
      author: 'AeroMark',
      license: 'CC BY 3.0',
      licenseUrl: 'https://creativecommons.org/licenses/by/3.0',
      source: 'https://commons.wikimedia.org/wiki/File:The_Mount_Pinatubo_today!_Drone_footage.webm',
    },
  },
];
