import type { Stat } from './content';
import { glossary } from './glossary';
import type { CalendarEvent } from '../lib/monthGrid';
import { topMountainColumns, topMountains } from './topMountains';

interface BlockHead {
  eyebrow?: string;
  title?: string;
  intro?: string;
  updated?: string; // "Updated Dec 3, 2026": live officer entries only
  collapse?: boolean; // shown closed under its title; a click opens it
}

// href: external link (e.g. a Google Drive / Photos album), opened in a new tab.
// person: someone the card names (a committee head), shown with their photo and opening their profile.
interface CardItem { title: string; description: string; tag?: string; meta?: string; href?: string; linkLabel?: string; person?: { role: string; name: string; uid?: string } }

export type ContentBlock = BlockHead & (
  | { type: 'text'; paragraphs: string[] }
  | { type: 'stats'; items: Stat[] }
  | { type: 'cards'; items: CardItem[] }
  | { type: 'steps'; items: { title: string; description: string }[] }
  | { type: 'table'; columns: string[]; rows: string[][]; pageSize?: number; links?: string[] } // links: per row, on column 2
  | { type: 'timeline'; items: { year: string; title: string; description: string }[] }
  | { type: 'people'; items: { role: string; name: string; note?: string; photo?: string; batch?: string; uid?: string; term?: string }[] }
  | { type: 'quotes'; items: { quote: string; name: string; meta: string }[] }
  | { type: 'checklist'; items: string[] }
  | { type: 'rich'; text: string } // officer text: **bold**, *italic*, - lists, https links (RichDoc)
  | { type: 'calendar'; events: CalendarEvent[] }
);

// Sample content for peer review — names, dates, and figures are illustrative, not official MMS records.
export const subpageContent: Record<string, ContentBlock[]> = {
  '/about/glossary': [
    { type: 'cards', eyebrow: 'Glossary', title: 'MMS terms, explained.', items: glossary.map((g) => ({ tag: g.term, title: g.name, description: g.about })) },
  ],
  // ── About MMS ──────────────────────────────────────────────
  '/about/our-story': [
    {
      type: 'text', eyebrow: 'Who we are', title: 'Founded on the summit of Mt. Makiling.',
      paragraphs: [
        'The Metropolitan Mountaineering Society, also known as MMS or MetropolitanMS, is a Manila-based outdoor organization registered with the Philippine Securities and Exchange Commission as a non-stock, non-profit organization.',
        'MMS was founded on March 13, 1994 at the summit of Mt. Makiling in Laguna by the eight founding members below.',
        'Most members still come from Metro Manila, but the society now has members across the country and abroad. Wherever enough members live close together, an informal chapter forms, like the MMS-US chapter, to celebrate the bond that ties every member.',
      ],
    },
    { type: 'stats', items: [{ value: '1994', label: 'Founded on Mt. Makiling' }, { value: '8', label: 'Founding members' }, { value: '30+', label: 'Years on the trail' }, { value: 'MMS-US', label: 'Overseas chapter' }] },
    {
      type: 'people', eyebrow: 'Founding members', title: 'The eight on Mt. Makiling, March 1994.',
      items: ['Dennis Sacro', 'Ed Ocampo', 'Long Henson', 'Anne De Leon-Sacro', 'Jeric Yaya', 'Joey Avila', 'Richard Kahulugan', 'Boying Amio']
        .map((name) => ({ role: 'Founding member', name, ...(name === 'Long Henson' ? { uid: 'QBIPNT85d9fMPZWfoX8EhtqNCBR2' } : {}) })), // uid: account by sign-in email
    },
    {
      type: 'cards', eyebrow: 'Traditions', title: 'How we do things.',
      items: [
        { title: 'Batches named after mountains', description: 'Since 1996, every BMC batch carries the name of a mountain, and the first two batches were named too: Halcon (1994), Pulag (1995), Guiting-guiting (1996).' },
        { title: 'Anniversary Climb', description: 'Every March, a climb to celebrate the founding of MMS.' }, // traditional climbs: Board Resolution MMS-08-003
        { title: "President's Climb", description: 'Near the end of the year, the organization’s thanksgiving climb.' },
        { title: 'Exposure Climbs', description: 'From July to November, climbs that show prospective members what climbing with MMS is like, with night socials and a talk on MMS.' },
        { title: 'Hardcore', description: 'Since 1998, members who summit Mt. Halcon earn the title “Hardcore.”' },
        { title: 'Sportsfest & the Four Tribes', description: 'An annual games weekend where the Aeta, Badjao, Mangyan, and Tasaday tribes compete for the championship.' },
        { title: 'Beachineering', description: 'The annual beach outing that closes the training season before graduation.' },
        { title: 'MMS Kiddie Camp', description: 'First held at Mt. Makiling in 2000 for the Don Bosco Youth Group, and still part of the BMC season.' },
        { title: 'Awards Night & oath taking', description: 'Members are recognized at the year-end Christmas party, where new members take their oath.' },
      ],
    },
    {
      // Tribe representatives, appointed by MMS Executive Orders 03–04 s. 2026 (same people as Leadership → Appointed).
      type: 'people', eyebrow: 'The Four Tribes', title: 'Who leads each tribe, 2026.',
      items: [
        { role: 'Aeta representative', name: 'Mericris Galvan', uid: 'WXi0xn4gBDXe7sEvQnOC2Qwinkt1' },
        { role: 'Badjao representative', name: 'Rafael Garlan', uid: '1R4u6WPUucJeVs6AwHnI' },
        { role: 'Mangyan representative', name: 'Julius Irvin Ramirez', uid: 'tK4sQMyaxhK4Di1A4AYO' },
        { role: 'Tasaday representative', name: 'Charissma Jadie', uid: 'mUyultXzf0R4Gs2YcMcVqSyrESz2' },
      ],
    },
  ],
  '/about/mission': [
    {
      type: 'cards', eyebrow: 'Why we exist', title: 'Mission & vision.',
      items: [
        { tag: 'Mission', title: 'Our mission', description: 'We commit to develop ourselves in protecting the environment by promoting responsible mountaineering and other outdoor related activities.' },
        { tag: 'Vision', title: 'Our vision', description: 'Shaping people for nature.' },
      ],
    },
    {
      type: 'checklist', eyebrow: 'What we work toward', title: 'Our objectives.',
      items: [
        'Educate people by conducting trainings, seminars, forums, and conferences related to outdoor activities.',
        'Undertake social, civic, and environmental projects.',
        'Advocate and be a role model of values and wilderness ethics.',
        'Foster friendship and camaraderie.',
        'Establish national and global presence through networking and coordination with other organizations.',
        'Generate funds and resources and acquire and sell properties.',
      ],
    },
    {
      type: 'cards', eyebrow: 'What we stand on', title: 'The 4 pillars.',
      items: [
        { title: 'Loyalty', description: 'We uphold the MMS Constitution, follow our leaders, and commit ourselves to the organization.' },
        { title: 'Camaraderie', description: 'We respect each other, complement our differences, and are responsible for each other at all times.' },
        { title: 'Love of Nature', description: 'We protect and preserve nature and live an environment-friendly lifestyle.' },
        { title: 'Trust', description: 'We rely on each other on and off the trail, and we keep our word to our teammates.' },
      ],
    },
    {
      type: 'text', eyebrow: 'The MMS Creed', title: 'Once an MMS, forever an MMS.',
      paragraphs: [
        'We the members of the Metropolitan Mountaineering Society protect and preserve nature. We share in that responsibility by engaging and promoting outdoor related activities and by actively participating in an environment friendly lifestyle.',
        'We the members of the Metropolitan Mountaineering Society abide by and uphold the MMS Constitution. We respect and follow our leaders, our culture and our traditions. We commit ourselves to the organization. We support its projects and activities.',
        'We the members of the Metropolitan Mountaineering Society value camaraderie. We respect each other and we complement our differences. We will always be responsible for each other at all times.',
        'We the members of the Metropolitan Mountaineering Society believe that we have a responsibility to ourselves. We practice and cultivate a healthy physical, mental and spiritual way of life. We continuously enrich ourselves with the skills related to our sports and the environment.',
        'And in all of these, we shall always remember that “Once an MMS, forever an MMS!”', // wording: MMS Creed.pdf (official records)
      ],
    },
    {
      // Plain-words summary of "MMS 2003 Constitution and By-Laws.pdf" (official records); amend there first.
      type: 'cards', eyebrow: 'The MMS Constitution (2003), in brief', title: 'How MMS is run.',
      items: [
        { tag: 'Membership', title: 'Who is a member', description: 'Anyone 18 or older, of any nationality, who completes the Basic Mountaineering Course and takes the Oath of Membership. Members are Regular (BMC done, induction climb, annual fee paid; can vote and run for office), Probationary (still finishing the course) or Honorary (chosen by the Board for their contribution). Membership is for life unless the Board cancels it for valid cause.' },
        { tag: 'Board of Trustees', title: 'Five trustees set policy', description: 'Regular members of at least 3 years, 21 or older, elected for 4 years (at most three terms in a row). They pass Board Resolutions, keep the 3-year plan, approve the officers’ annual plans and review them twice a year.' },
        { tag: 'Officers', title: 'The ExeCom runs the club', description: 'President, Vice-President, Treasurer, Secretary and PRO, elected for two years (January to December). They carry out the Board’s resolutions and issue Executive Orders. The President supervises the Training Committee.' },
        { tag: 'Committees', title: 'Where the work happens', description: 'Training Committee (the latest batch plus appointed members; runs recruitment and training), Special Projects, STEC (special trainings and seminars), Publications, COMELEC, Ad Hoc, Team MMS, Search and Rescue Group and Photography. Committees plan their own projects and report back within 30 days.' },
        { tag: 'Elections', title: 'Every two years', description: 'In the first week of December, by secret ballot run by the COMELEC. An officer or trustee can be removed by a three-fourths vote of a special general meeting.' },
        { tag: 'Discipline', title: 'Fair process', description: 'A signed written complaint starts an Ad Hoc Committee investigation and a hearing. Decisions can be appealed to the Board, then to the general assembly. Expulsion needs a two-thirds vote of the members.' },
        { tag: 'Meetings and funds', title: 'The year in order', description: 'The annual meeting is in December; a quorum is 10 regular members. Funds come from fees, dues, gifts and donations; the fiscal year runs January to December. Recruitment and training run January to November.' },
        { tag: 'Amendments', title: 'Changing the Constitution', description: 'Two-thirds of the regular members present at a General Assembly can amend or repeal any part of it.' },
      ],
    },
    {
      type: 'text', eyebrow: 'Preamble of the Philippine Constitution', title: 'We, the sovereign Filipino people.',
      paragraphs: [
        'We, the sovereign Filipino people, imploring the aid of Almighty God, in order to build a just and humane society, and establish a Government that shall embody our ideals and aspirations, promote the common good, conserve and develop our patrimony, and secure to ourselves and our posterity, the blessings of independence and democracy under the rule of law and a regime of truth, justice, freedom, love, equality, and peace, do ordain and promulgate this Constitution.',
      ],
    },
  ],
  '/about/leadership': [
    {
      // uid: the person's account, found by their sign-in email (owner ask 2026-12-17); emails stay off the page.
      type: 'people', eyebrow: 'Executive Committee', title: 'Execom.',
      items: [
        { role: 'President', name: 'Admer Dablio', uid: 'WYtzIMUFEpbJpqQULA137AoQzLm1', term: '2025–2027' }, // terms: owner, 2026-12-17
        { role: 'Vice President', name: 'Kenneth Esguerra', uid: '3l86YaI3RaV7hMELcHDLDiAeRcm2' },
        { role: 'Secretary', name: 'Daniella Ruanes', uid: '61pXOyGKlfUdLWQ7qb0zxUXbn6v1' },
        { role: 'Treasurer', name: 'Elizabeth Villacino', uid: '8CkjdO5LlcvXSI2jU9uy' },
        { role: 'PRO', name: 'Raven Arguelles', uid: 'rIHhjWt1QQTUfxJKWRpDdqESCnz2' },
      ],
    },
    {
      type: 'people', eyebrow: 'Training Committee', title: 'TComm.',
      items: [
        { role: 'Training Committee Chairman (TCC)', name: 'Faye Roderos', uid: 'yW9THADpKpSqqsDz1KT5ftuVmlY2', term: '2026' },
        { role: 'Assistant Training Committee Chairman (ATCC)', name: 'Anna Labao', uid: 'x7yaVnDBjHZvXK7zHvCAvapg0GM2', term: '2026' },
        { role: 'Training Finance Officer (TFO)', name: 'Jean La Valle', uid: 'nriMfZJgFEfgtPDQEjZe5sh9nBK2', term: '2026' }, // MMS EO No. 01 s. 2026
      ],
    },
    {
      type: 'people', eyebrow: 'Board of Trustees', title: 'BOT.',
      items: [
        { role: 'Trustee', name: 'Enzo Nacino', uid: 'ANtlDNf8VZP12c9AHJP9NFRXLDE2' },
        { role: 'Trustee', name: 'Mau Romarate', uid: 'Aed57BjPgibsJwNGgKPLT6mcmkI3' },
        { role: 'Trustee', name: 'Herbert Ymata', uid: 'P2qXV1k3iXnoxJAaqBvR' },
        { role: 'Trustee', name: 'Emoi Dedicatoria', uid: 'EaanjfVV0MKd77ajjkJI' },
        { role: 'Trustee', name: 'Apolinario Nacino', uid: '1mLZiI3dxeNomZzJSvKuyH2Bke62' },
      ],
    },
    {
      type: 'people', eyebrow: 'Appointed officers', title: 'Appointed.', // MMS EO Nos. 03 and 04, s. 2026
      items: [
        { role: 'Financial Auditor', name: 'Mericris Galvan', uid: 'WXi0xn4gBDXe7sEvQnOC2Qwinkt1', term: '2026' },
        { role: 'Tribe Representative (Aeta)', name: 'Mericris Galvan', uid: 'WXi0xn4gBDXe7sEvQnOC2Qwinkt1', term: '2026' },
        { role: 'Tribe Representative (Badjao)', name: 'Rafael Garlan', uid: '1R4u6WPUucJeVs6AwHnI', term: '2026' },
        { role: 'Tribe Representative (Mangyan)', name: 'Julius Irvin Ramirez', uid: 'tK4sQMyaxhK4Di1A4AYO', term: '2026' },
        { role: 'Tribe Representative (Tasaday)', name: 'Charissma Jadie', uid: 'mUyultXzf0R4Gs2YcMcVqSyrESz2', term: '2026' },
      ],
    },
    {
      type: 'table', eyebrow: 'Past presidents', title: 'Those who led before.',
      columns: ['Term', 'President'],
      rows: [['2024–2026', 'Andrea Lim'], ['2022–2024', 'Carlo Reyes'], ['2020–2022', 'Grace Manalo'], ['2018–2020', 'Dennis Aquino'], ['2016–2018', 'Ramon Villareal']],
    },
  ],
  '/about/committees': [
    {
      type: 'cards', eyebrow: 'Working teams', title: 'Our committees.',
      intro: 'Every member is encouraged to join at least one committee.',
      items: [
        // From the MMS 2003 Constitution and By-Laws (owner's Drive, read 2026-12-17). Heads: only where known; set the rest in Admin → Committees.
        { tag: 'Training', title: 'Training Committee', person: { role: 'Training Committee Chairman (TCC)', name: 'Faye Roderos', uid: 'yW9THADpKpSqqsDz1KT5ftuVmlY2' }, description: 'The latest batch plus appointed members. Runs recruitment and the Basic Mountaineering Course, January to November, and reports to the President.' },
        { tag: 'Projects', title: 'Special Projects', description: 'Named in the Constitution; details to follow from the committee.' },
        { tag: 'Training', title: 'STEC', description: 'Special Trainings and Seminars: courses and talks beyond the basic course.' },
        { tag: 'Media', title: 'Publications', description: 'Named in the Constitution; details to follow from the committee.' },
        { tag: 'Elections', title: 'COMELEC', description: 'Runs the elections every two years in December, by secret ballot, and proclaims the winners.' },
        { tag: 'Discipline', title: 'Ad Hoc Committee', description: 'Formed by the Board of Trustees to investigate a signed complaint and hold a hearing; reports its findings to the Board.' },
        { tag: 'Team', title: 'Team MMS', description: 'Named in the Constitution; details to follow from the committee.' },
        { tag: 'Safety', title: 'Search and Rescue Group', description: 'Named in the Constitution; details to follow from the committee.' },
        { tag: 'Media', title: 'Photography', description: 'Named in the Constitution; details to follow from the committee.' },
      ],
    },
  ],
  '/about/history': [
    {
      type: 'timeline', eyebrow: 'Milestones', title: 'Three decades on the trail.',
      items: [
        { year: '1994', title: 'MMS is founded', description: 'Founded on March 13 at Mt. Makiling, Laguna, by Dennis Sacro, Long Henson, Ed Ocampo, Jeric Yaya, Boying Amio, Richard Kahulugan, Joey Avila, and Anne De Leon-Sacro. First known as Nature’s Camp, then renamed at Jeric Yaya’s suggestion. Registered with the SEC as a non-stock, non-profit organization.' },
        { year: '1994', title: 'First BMC', description: 'The first Basic Mountaineering Course runs at Maculot, Romelo, Lukban, and Banahaw. Batch 94 (Halcon) graduates 17 members.' },
        { year: '1995', title: 'The MMS Explorer', description: 'The MMS Explorer newsletter debuts, and the society climbs Mt. Pulag twice.' },
        { year: '1996', title: 'MMS goes online', description: 'Long Henson launches the MMS website, the second website of a local mountaineering group. Boying Amio summits Mt. Fuji, the first member to climb abroad.' },
        { year: '1997', title: 'First Mt. Apo summit', description: 'Edwin Serapio and Long Henson become the first MMS members to reach the summit of Mt. Apo. Bobby Gamboa designs a new logo.' },
        { year: '1998', title: 'First MMS Olympics', description: 'The first MMS Olympics are held in Puerto Galera. A Search and Rescue Group forms after members complete PAF 505 training.' },
        { year: '1999', title: 'The MMS Book', description: 'The MMS Book, the first local mountaineering book in the Philippines, is launched.' },
        { year: '2000', title: 'Team MMS', description: 'Team MMS is established and places 10th of 44 teams at the Mt. Pinatubo PRO-AM Challenge. The first MMS Kiddie Camp is held at Mt. Makiling.' },
        { year: '2001', title: 'Open Climb season', description: 'The annual Open Climb season becomes an official program.' },
        { year: '2002', title: 'First woman president', description: 'Anne Castro becomes the first woman to serve as MMS president.' },
        { year: '2003', title: 'Leave No Trace', description: 'MMS trains Leave No Trace trainers and leads LNT workshops.' },
        { year: '2024', title: '30 years of MMS', description: 'The society celebrates its 30th anniversary on March 16.' },
      ],
    },
  ],

  // ── Explore ────────────────────────────────────────────────
  '/explore/mountains': [
    {
      type: 'table', eyebrow: 'Mountain guide', title: 'Mountains we climb.',
      intro: 'Trail class uses the 1–9 scale common among Philippine mountaineers. Major climbs are typically multi-day or high-altitude; minor climbs are day hikes or easy overnights. Always confirm conditions before a climb.',
      columns: ['Mountain', 'Province', 'Elevation', 'Type', 'Trail class', 'Typical duration'],
      rows: [
        ['Mt. Apo', 'Davao del Sur / Cotabato', '2,954 MASL', 'Major', '7/9', '3 days'],
        ['Mt. Pulag', 'Benguet', '2,922 MASL', 'Major', '3/9 (Ambangeg) · 7/9 (Akiki)', '2–3 days'],
        ['Mt. Kitanglad', 'Bukidnon', '2,899 MASL', 'Major', '6/9', '2 days'],
        ['Mt. Halcon', 'Oriental Mindoro', '2,582 MASL', 'Major', '9/9', '4 days'],
        ['Mt. Kanlaon', 'Negros', '2,465 MASL', 'Major', '7/9', '2 days'],
        ['Mt. Guiting-Guiting', 'Romblon', '2,051 MASL', 'Major', '9/9', '2–3 days'],
        ['Mt. Ulap', 'Benguet', '1,846 MASL', 'Minor', '3/9', 'Day hike'],
        ['Tarak Ridge', 'Bataan', '1,130 MASL', 'Minor', '5/9', 'Overnight'],
        ['Mt. Arayat', 'Pampanga', '1,026 MASL', 'Minor', '4/9', 'Day hike'],
        ['Mt. Batulao', 'Batangas', '811 MASL', 'Minor', '4/9', 'Day hike'],
        ['Mt. Daraitan', 'Rizal', '739 MASL', 'Minor', '4/9', 'Day hike'],
        ['Pico de Loro', 'Cavite / Batangas', '664 MASL', 'Minor', '4/9', 'Day hike'],
      ],
    },
    {
      type: 'table', eyebrow: 'Top 100', title: 'Highest peaks in the Philippines.',
      intro: 'Ranked by elevation from Wikipedia’s list, which is incomplete (e.g. Mt. Kitanglad’s main peak is missing). Trail classes and types are estimates on the 1–9 Pinoy Mountaineer scale, pending Climbs Committee review; “—” means not yet rated. Confirm conditions and permits with the Climbs Committee before any climb.',
      columns: topMountainColumns, rows: topMountains, pageSize: 20,
    },
  ],
  '/explore/trails': [
    {
      type: 'table', eyebrow: 'Established itineraries', title: 'MMS standard routes.',
      intro: 'Routes reviewed and approved by the Climbs Committee and SART.',
      columns: ['Trail', 'Mountain', 'Jump-off', 'Distance', 'Duration'],
      rows: [
        ['Akiki–Ambangeg traverse', 'Mt. Pulag', 'Bokod, Benguet', '22 km', '3 days'],
        ['Tawangan–Akiki', 'Mt. Pulag', 'Kabayan, Benguet', '24 km', '3 days'],
        ['Kidapawan–Sta. Cruz traverse', 'Mt. Apo', 'Kidapawan City', '28 km', '3 days'],
        ['Kibungan Cross Country', 'Tagpew–Oten–Tagpaya', 'Kibungan, Benguet', '26 km', '3 days'],
        ['Bakun Trilogy', 'Kabunian–Tagpew–Lobo', 'Bakun, Benguet', '30 km', '3 days'],
        ['Nasugbu Trilogy', 'Batulao–Talamitam–Apayang', 'Nasugbu, Batangas', '18 km', '2 days'],
        ['Tarak Ridge via Alas-asin', 'Mt. Mariveles', 'Mariveles, Bataan', '14 km', 'Overnight'],
      ],
    },
    {
      type: 'steps', eyebrow: 'Sample itinerary', title: 'Mt. Pulag via Akiki.',
      items: [
        { title: 'Day 0 · Travel', description: '22:00 assembly in Quezon City. Overnight bus to Baguio, transfer to Kabayan.' },
        { title: 'Day 1 · Eddet River', description: 'DENR orientation, start trek 08:00. Camp at Eddet River by 15:00.' },
        { title: 'Day 2 · Marlboro Country', description: 'Climb the “killer trail” through mossy forest to Marlboro Country camp.' },
        { title: 'Day 3 · Summit & exit', description: '03:00 summit assault for sunrise. Descend via Ambangeg, back in Manila by night.' },
      ],
    },
  ],
  '/explore/climb-log': [
    { type: 'stats', items: [{ value: '68', label: 'Climbs in 2026' }, { value: '41', label: 'Minor climbs' }, { value: '19', label: 'Major climbs' }, { value: '8', label: 'Special & outreach' }] },
    {
      type: 'table', eyebrow: 'Recent climbs', title: 'Climb log.',
      columns: ['Date', 'Climb', 'Type', 'Team leader', 'Pax', 'Status'],
      rows: [
        ['Sep 19–22, 2026', 'Mt. Apo (Kidapawan)', 'Special', 'Mikee Santos', '24', 'Completed'],
        ['Sep 12–13, 2026', 'Tarak Ridge', 'Minor', 'Joel Ramirez', '18', 'Completed'],
        ['Sep 5–6, 2026', 'Mt. Daraitan', 'Minor', 'Ana Villanueva', '22', 'Completed'],
        ['Aug 28–30, 2026', 'Mt. Kitanglad', 'Major', 'Edgar Lualhati', '14', 'Completed'],
        ['Aug 22, 2026', 'Pico de Loro', 'Minor', 'Rico Tan', '30', 'Completed'],
        ['Aug 15–16, 2026', 'Mt. Ulap', 'Minor', 'Bea Gonzales', '26', 'Completed'],
        ['Aug 8–10, 2026', 'Mt. Guiting-Guiting', 'Major', 'Benjie Ocampo', '10', 'Turned back (weather)'],
        ['Aug 1, 2026', 'Mt. Arayat', 'Minor', 'Carla Medina', '20', 'Completed'],
      ],
    },
  ],
  '/explore/destinations': [
    {
      type: 'stats',
      items: [
        { value: '7', label: 'Destination groups, from Luzon to abroad' },
        { value: '2,954 MASL', label: 'Mt. Apo, the highest peak in the Philippines' },
        { value: '4,095 m', label: 'Mt. Kinabalu in Sabah, Malaysia, a special climb' },
      ],
    },
    {
      type: 'cards', eyebrow: 'By region', title: 'Where we go.',
      intro: 'Elevations are from the Top 100 list on the Mountains page. Trail classes and fees are set per climb.',
      items: [
        { tag: 'Luzon', title: 'Cordillera', meta: 'Pulag 2,922 MASL · Ulap · Kibungan · Bakun', description: 'Pine forests, mossy trails and sea-of-clouds sunrises. Mt. Pulag is the highest peak in Luzon. Summits are cold, so pack warm layers. Home of our major climbs.' },
        { tag: 'Luzon', title: 'Southern Tagalog', meta: 'Batulao · Pico de Loro · Daraitan', description: 'Trails a few hours from Metro Manila, good for first climbs, day hikes and training. Weekends fill up, so reserve early.' },
        { tag: 'Luzon', title: 'Central Luzon', meta: 'Tarak · Arayat · Pinatubo', description: 'Volcanic landscapes, ridges and the famous Pinatubo crater lake. Volcano trails follow PHIVOLCS advisories.' },
        { tag: 'Islands', title: 'Mindoro & Romblon', meta: 'Halcon 2,582 MASL · Guiting-Guiting 2,051 MASL', description: 'Both rate 9/9 on the trail-class scale: steep, remote and demanding. Reserved for experienced members.' },
        { tag: 'Visayas', title: 'Negros', meta: 'Kanlaon 2,465 MASL · Talinis 1,903 MASL', description: 'An active volcano and rainforest. Kanlaon climbs depend on PHIVOLCS advisories and can close at short notice.' },
        { tag: 'Mindanao', title: 'Mindanao', meta: 'Apo 2,954 MASL · Dulangdulang 2,938 MASL · Kitanglad', description: 'The country’s highest summits and some of its oldest forests. Long travel, so these are multi-day major climbs.' },
        { tag: 'Abroad', title: 'International', meta: 'Kinabalu 4,095 m · Fuji 3,776 m · Rinjani 3,726 m', description: 'Special climbs abroad, open to members who meet the experience requirements. Check passport validity and entry rules early.' },
      ],
    },
    {
      type: 'table', eyebrow: 'When to go', title: 'Seasons on the trail.',
      columns: ['Months', 'Weather', 'What it means for a climb'],
      rows: [
        ['Nov – Feb', 'Cool and mostly dry (northeast monsoon, “amihan”)', 'Clear mornings and sea-of-clouds views in the Luzon highlands. Summits are cold: bring warm layers.'],
        ['Mar – May', 'Hot and dry', 'Dry trails and strong midday sun. Start before dawn and carry extra water.'],
        ['Jun – Oct', 'Rainy season; typhoons are most frequent Aug – Oct', 'Slippery trails, swollen river crossings and closures. Climbs can be postponed or cancelled at short notice.'],
      ],
    },
    {
      type: 'steps', eyebrow: 'Behind the schedule', title: 'From destination to climb.',
      items: [
        { title: 'Propose', description: 'The Climbs Committee picks destinations for the season and checks the trail class.' },
        { title: 'Risk review', description: 'SART reviews the route, weather exposure and exit options before the climb is announced.' },
        { title: 'Arrange', description: 'The committee coordinates permits, local guides and transport.' },
        { title: 'Announce', description: 'The climb goes on the calendar and the Open Climbs page with its details.' },
      ],
    },
    {
      type: 'checklist', eyebrow: 'Choosing', title: 'Pick a destination that fits you.',
      items: [
        'New to hiking? Start with the Southern Tagalog day hikes.',
        'Trail class 5–9 climbs are Advanced: join them after several moderate climbs.',
        'Check PAGASA forecasts, and PHIVOLCS advisories before any volcano climb.',
        'Going abroad? Check passport validity, visas and travel insurance months ahead.',
      ],
    },
    {
      type: 'text', eyebrow: 'Good to know', title: 'Trails change.',
      paragraphs: [
        'Typhoons, volcanic alerts and local government orders can close a trail or cancel a climb at short notice. Changes are posted on the Announcements page.',
        'Always follow the park rules and the guides of the area, and practise Leave No Trace.',
      ],
    },
  ],

  // ── Activities ─────────────────────────────────────────────
  '/activities/calendar': [
    {
      type: 'calendar', eyebrow: 'Q4 2026 & 2027 training season', title: 'Calendar of activities.',
      events: [
        { start: '2026-10-10', end: '2026-10-11', title: 'Mt. Marami open climb', kind: 'Open Climb', detail: 'Members & guests' },
        { start: '2026-10-18', title: 'Map & compass navigation workshop', kind: 'Training', detail: 'UP Diliman', details: 'Fee: to be announced', course: 'outdoor-skills' },
        { start: '2026-10-25', title: 'Knots & basic rope work workshop', kind: 'Training', detail: 'MMS clubhouse', details: 'Fee: to be announced', course: 'outdoor-skills' },
        { start: '2026-10-17', title: 'BMCM 32 orientation', kind: 'Training', detail: 'Applicants', course: 'bmcm' },
        { start: '2026-10-24', end: '2026-10-26', title: 'Kibungan Cross Country', kind: 'Open Climb', detail: 'Members & guests' },
        { start: '2026-10-31', title: 'Trail clean-up: Mt. Batulao', kind: 'Conservation', detail: 'Everyone' },
        { start: '2026-11-07', end: '2026-11-08', title: 'Mt. Timbak – Mt. Tabayoc', kind: 'Open Climb', detail: 'Members & guests' },
        { start: '2026-11-14', title: 'Wilderness First Aid (Day 1)', kind: 'Training', detail: 'Members', course: 'first-aid' },
        { start: '2026-11-15', title: 'Trail cooking & food planning workshop', kind: 'Training', detail: 'MMS clubhouse', details: 'Fee: to be announced', course: 'outdoor-skills' },
        { start: '2026-11-20', end: '2026-11-22', title: 'Mt. Pulag via Tawangan–Akiki', kind: 'Open Climb', detail: 'Members & guests' },
        { start: '2026-11-22', title: 'Ultralight packing workshop', kind: 'Training', detail: 'Online', details: 'Free', course: 'outdoor-skills' },
        { start: '2026-11-28', end: '2026-11-30', title: 'Bakun Trilogy', kind: 'Open Climb', detail: 'Members & guests' },
        { start: '2026-11-29', end: '2026-12-02', title: 'Mt. Kinabalu', kind: 'Special', detail: 'Members' },
        { start: '2026-12-05', title: 'School supply drive: Tanay, Rizal', kind: 'Outreach', detail: 'Everyone' },
        { start: '2026-12-06', title: 'Camp craft & tent pitching workshop', kind: 'Training', detail: 'Tanay, Rizal', details: 'Fee: to be announced', course: 'outdoor-skills' },
        { start: '2026-12-06', title: 'Basic Life Support (BLS)', kind: 'Training', detail: 'Members', course: 'first-aid' },
        { start: '2026-12-12', end: '2026-12-13', title: 'Nasugbu Trilogy', kind: 'Open Climb', detail: 'Members & guests' },
        { start: '2026-12-19', title: 'MMS Christmas party & awards night', kind: 'Organization', detail: 'Members' },
        { start: '2027-01-03', title: 'BMCM Orientation', kind: 'Training', detail: 'Venue to be announced', course: 'bmcm' },
        { start: '2027-01-16', end: '2027-01-17', title: 'Basic Mountaineering Course Proper', kind: 'Training', detail: 'Nature Discovery Camp, Tagaytay City', course: 'bmcm' },
        { start: '2027-01-23', title: 'Basic Life Support (BLS) and First Aid Response', kind: 'Training', detail: 'Powerlink, Roxas Boulevard, City of Manila', course: 'bmcm' },
        { start: '2027-02-06', end: '2027-02-07', title: 'First Minor Training Hike, Map Reading, Orienteering, and Team Building', kind: 'Training', detail: 'Mt. Marami, Maragondon, Cavite', course: 'bmcm' },
        { start: '2027-02-20', end: '2027-02-21', title: 'Second Minor Training Hike and Cook Fest', kind: 'Training', detail: 'Mt. Polis, Bauko, Mountain Province', course: 'bmcm' },
        { start: '2027-03-06', end: '2027-03-07', title: 'Third Minor Training Hike and Night Trek', kind: 'Training', detail: 'Mt. Lantik, Nasugbu, Batangas', course: 'bmcm' },
        { start: '2027-03-13', title: 'MMS 33rd Foundation Anniversary', kind: 'Organization', detail: 'Venue to be announced' },
        { start: '2027-03-20', title: 'Indoor Wall Climb', kind: 'Training', detail: 'Power-up Alabang, Muntinlupa City', course: 'bmcm' },
        { start: '2027-04-03', end: '2027-04-04', title: 'First Major Training Hike', kind: 'Training', detail: 'Mt. Purgatory, Bokod, Benguet', course: 'bmcm' },
        { start: '2027-04-10', end: '2027-04-11', title: 'Outdoor Rappelling and Rock Climb', kind: 'Training', detail: 'Wawa, Rodriguez, Rizal', course: 'bmcm' },
        { start: '2027-04-24', end: '2027-04-25', title: 'Second Major Training Hike', kind: 'Training', detail: 'Mt. Kalawitan, Sabangan, Mountain Province', course: 'bmcm' },
        { start: '2027-05-08', end: '2027-05-09', title: 'Panagbangi MMS 2027 Sportsfest', kind: 'Organization', detail: 'JE Camp, Tanay, Rizal' },
        { start: '2027-05-22', end: '2027-05-23', title: 'Panagbangi MMS 2027 Beachineering', kind: 'Organization', detail: 'Beach in Batangas' },
        { start: '2027-06-05', end: '2027-06-06', title: 'BMCM Graduation Program and Rites', kind: 'Training', detail: 'Batch 2027 choice of venue', course: 'bmcm' },
        { start: '2027-12-04', title: 'Oath Taking (MMS Christmas Party)', kind: 'Organization', detail: 'Venue to be announced. Induction rites happen during open climbs, Jul–Dec 2027' },
      ],
    },
  ],
  '/activities/special-events': [
    {
      type: 'cards', eyebrow: 'Signature events', title: 'Our yearly traditions.',
      items: [
        { tag: 'March', title: 'Anniversary celebration', description: 'MMS celebrates its founding every March. The 30th anniversary was held on March 16, 2024.' },
        { tag: 'May', title: 'Sportsfest', description: 'A weekend of traditional games where the Four Tribes compete for the championship.' },
        { tag: 'May–June', title: 'Beachineering', description: 'The annual beach outing that closes the training season, just before BMC graduation.' },
        { tag: 'BMC season', title: 'MMS Kiddie Camp', description: 'An outdoor camp for kids, first held at Mt. Makiling in 2000 for the Don Bosco Youth Group.' },
        { tag: 'December', title: 'Christmas party & oath taking', description: 'The year-end gathering with Awards Night and the oath taking of new members.' },
      ],
    },
    {
      type: 'text', eyebrow: 'Sportsfest', title: 'The Four Tribes.',
      paragraphs: [
        'Sportsfest is held every year to promote camaraderie among members. It gives members a chance to try traditional sports and helps spot athletic talent that could lead to a slot on Team MMS or other sporting pursuits.',
        'It began in 1998 as the first MMS Summer Games in Puerto Galera, Mindoro, where newcomers took on veterans. The veterans won that first MMS Olympics. Later games used color-coded teams until 2001, when the permanent Official Tribes were established. Every member belongs to a tribe for life.',
      ],
    },
    {
      type: 'table', eyebrow: 'Sportsfest champions', title: 'Championship years.',
      intro: 'Latest standings: 1. Tasaday · 2. Aeta · 3. Badjao · 4. Mangyan.',
      columns: ['Tribe', 'Titles', 'Championship years'],
      rows: [
        ['Aeta', '11', '2003, 2004, 2005, 2006, 2007, 2009, 2012, 2013, 2014, 2016, 2018'],
        ['Tasaday', '4', '2008, 2019, 2022, 2023'],
        ['Badjao', '1', '2011'],
        ['Mangyan', '1', '2010'],
      ],
    },
  ],

  // ── Community ──────────────────────────────────────────────
  '/community/members': [
    { type: 'stats', items: [{ value: '480+', label: 'Active members' }, { value: '62', label: 'Team leaders' }, { value: '38', label: 'SART members' }, { value: '31', label: 'BMC batches' }] },
    {
      type: 'people', eyebrow: 'Member spotlight', title: 'Meet our members.',
      items: [
        { role: 'Mountaineer of the Year 2025', name: 'Ana Villanueva', note: '42 climbs logged in one year' },
        { role: 'Team Leader of the Year 2025', name: 'Joel Ramirez', note: '18 climbs led, zero incidents' },
        { role: 'Volunteer of the Year 2025', name: 'Tess Navarro', note: '120 outreach hours' },
        { role: 'Newest batch', name: 'BMC Batch 31', note: '36 graduates, July 2026' },
      ],
    },
    {
      type: 'text', eyebrow: 'Team MMS', title: 'Our competitive arm.',
      paragraphs: [
        'Team MMS grew out of the first MMS Olympics in 1998, which showed how competitive MMS members can be. The first Team MMS formed in 2000 for the Mt. Pinatubo PRO-AM Challenge and finished 10th of 44 teams.',
        'From 2000 to 2011 the team raced the Guimaras Survival Challenge, San Miguel UJAR, the AXN Challenge, Carrera Habagat, San Miguel Enduro, TNF 100, the LLDA 200 km ultramarathon, and the NOMADs Bike Challenge.',
        'As adventure racing has declined, members now focus on road and mountain biking, multisport, and marathons, giving the society a healthy outlet beyond mountaineering.',
      ],
    },
  ],
  '/community/conservation': [
    { type: 'stats', items: [{ value: '12,400', label: 'Trees planted' }, { value: '3.2 t', label: 'Trash hauled out' }, { value: '27', label: 'Clean-up climbs' }, { value: '4', label: 'Partner LGUs' }] },
    {
      type: 'cards', eyebrow: 'Programs', title: 'Protecting the trails.',
      items: [
        { title: 'Adopt-a-Mountain: Batulao', description: 'Quarterly clean-ups and trail maintenance with the Nasugbu tourism office.' },
        { title: 'Native tree planting', description: 'Reforestation with native species in Tanay, Rizal, with our partner Dumagat community.' },
        { title: 'Carry-in, carry-out', description: 'Every participant brings home their own trash and one extra bag from the trail.' },
        { title: 'LNT trainer program', description: 'Members certified to teach Leave No Trace to guests, schools, and other groups.' },
      ],
    },
  ],
  '/community/volunteer': [
    {
      type: 'cards', eyebrow: 'Open roles', title: 'Volunteer with MMS.',
      items: [
        { tag: 'Outreach', title: 'School drive packers', meta: 'Nov 28 · 4 hours', description: 'Sort and pack school supplies for the December drive in Tanay.' },
        { tag: 'Conservation', title: 'Trail clean-up crew', meta: 'Oct 31 · Day hike', description: 'Join the Batulao clean-up climb. Gloves and sacks provided.' },
        { tag: 'Media', title: 'Climb photographers', meta: 'Ongoing', description: 'Document climbs and events for the newsletter and archive.' },
        { tag: 'Training', title: 'BMC facilitators', meta: 'Oct–Dec · Weekends', description: 'Assist instructors during BMCM 32 lectures and field sessions.' },
      ],
    },
    {
      type: 'steps', eyebrow: 'How to sign up', title: 'Three easy steps.',
      items: [
        { title: 'Pick a role', description: 'Choose an opening above that fits your schedule.' },
        { title: 'Message us', description: 'Send your name and the role to the committee head.' },
        { title: 'Show up', description: 'Attend the short briefing before the activity.' },
      ],
    },
  ],

  // ── Media ──────────────────────────────────────────────────
  '/media/stories': [
    {
      type: 'quotes', eyebrow: 'Testimonials', title: 'In their words.',
      items: [
        { quote: 'I joined an open climb not knowing anyone. Two years later, these are the people I trust with my life on the trail.', name: 'Bea Gonzales', meta: 'BMC Batch 28' },
        { quote: 'BMC taught me more than mountaineering. It taught me patience, preparation, and how to look after a team.', name: 'Rico Tan', meta: 'BMC Batch 25' },
        { quote: 'The team leaders checked on me every rest stop. As a first-timer on Pulag, I never felt left behind.', name: 'Maan Robles', meta: 'Guest, Mt. Pulag 2026' },
      ],
    },
    {
      type: 'cards', eyebrow: 'Climb stories', title: 'From the trail.',
      items: [
        { tag: 'Sep 2026', title: 'Twenty-four on Apo', meta: 'by Mikee Santos', description: 'How our biggest special climb of the year came together, from permits to the summit at dawn.' },
        { tag: 'Aug 2026', title: 'Turning back on Guiting-Guiting', meta: 'by Benjie Ocampo', description: 'Why the hardest decision on the knife-edge was also the right one.' },
        { tag: 'Jul 2026', title: 'Batch 31 graduates on Tarak', meta: 'by Joanna Mercado', description: 'Thirty-six new members, one long ridge, and a very wet graduation climb.' },
      ],
    },
  ],
  '/media/publications': [
    {
      type: 'cards', eyebrow: 'Publications', title: 'Read MMS.',
      items: [
        { tag: 'Newsletter', title: 'The MMS Explorer', meta: 'Since 1995', description: 'The society’s newsletter, first published in 1995 and later edited by Mark Salcedo and Edwin Esguerra.' },
        { tag: 'Book', title: 'The MMS Book', meta: '1999', description: 'The first local mountaineering book in the Philippines.' },
        { tag: 'Yearbook', title: 'MMS Year Book', meta: 'First edition 1998', description: 'A record of the year’s batch, climbs, and members.' },
        { tag: 'Email', title: 'E-Flash', meta: 'Since 1998', description: 'A weekly email update to members, started by Long Henson.' },
      ],
    },
  ],
  '/media/archives': [
    {
      type: 'table', eyebrow: 'Archives', title: 'From the vault.',
      columns: ['Year', 'Item', 'Type'],
      rows: [
        ['2024', '30th Anniversary Celebration recap', 'Video'],
        ['2004', 'MMS Constitution (2004 revision)', 'Document'],
        ['2002', 'MMS Constitution (2002)', 'Document'],
        ['1999', 'The MMS Book', 'Book'],
        ['1998', 'MMS Constitution (1998)', 'Document'],
        ['1998', 'First MMS Year Book', 'Yearbook'],
        ['1996', 'First MMS website', 'Web'],
        ['1995', 'First issue of the MMS Explorer', 'Newsletter'],
        ['1994', 'MMS Constitution (1994)', 'Document'],
      ],
    },
  ],
  '/media/photos': [
    {
      // Sample albums. Media Committee: add `href` = MMS-owned Drive/Photos folder link (see docs/solution-plan/SOLUTION-PLAN.md#media).
      type: 'cards', eyebrow: 'Albums', title: 'Recent albums.',
      intro: 'Full albums will be linked here once the MMS photo Drive is set up.',
      items: [
        { tag: '86 photos', title: 'Mt. Apo special climb', meta: 'Sep 2026', description: 'Lake Venado, the boulder face, and sunrise on the summit.' },
        { tag: '120 photos', title: 'BMC Batch 31 graduation', meta: 'Jul 2026', description: 'Tarak Ridge in the rain, and the induction that followed.' },
        { tag: '54 photos', title: 'Tanay tree planting', meta: 'Jun 2026', description: '1,500 native seedlings planted with our partner community.' },
      ],
    },
  ],

  // ── Membership ─────────────────────────────────────────────
  '/membership/benefits': [
    {
      type: 'cards', eyebrow: 'Why join', title: 'Member benefits.',
      items: [
        { title: 'Priority slots', description: 'First access to major and special climbs before they open to guests.' },
        { title: 'Member rates', description: 'Discounted climb fees, training fees, and MMS gear rentals.' },
        { title: 'Advanced training', description: 'Access to AMC, TL seminars, and SART training.' },
        { title: 'Member profile', description: 'Your climbs, certificates, and volunteer hours logged in one place.' },
        { title: 'Partner discounts', description: 'Discounts at partner outdoor stores, once partners are confirmed.' },
        { title: 'A lifelong community', description: 'Once an MMS, forever an MMS.' },
      ],
    },
    {
      type: 'table', eyebrow: 'Dues', title: 'Membership fees.',
      columns: ['Item', 'Amount', 'Notes'],
      rows: [
        ['BMCM course fee', 'To be announced', 'Posted each season by the Membership Committee'],
        ['Annual dues', 'To be announced', 'Posted each season by the Membership Committee'],
      ],
    },
  ],
  '/membership/login': [
    {
      type: 'text', eyebrow: 'New here?', title: 'No account yet?',
      paragraphs: [
        'Choose Sign in, then “Create an account”. A free account is all you need to join an open climb as a guest.',
        'For records from before this site, contact the Membership Committee.',
      ],
    },
  ],
};
