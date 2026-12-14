// Training course pages (program layout, editable under Admin → Program pages). Session dates live in the Calendar of Activities.
import { ASK_US } from './joinLinks';
import { leaveNoTrace } from './leaveNoTrace.ts';
import type { ProgramPageData } from './pages.ts';

const training = { eyebrow: 'Training', image: '/images/section-training.webp', accent: 'var(--navy)' };
const ask = (title: string, text: string) => ({ title, text, label: 'Send us a message', href: ASK_US });

const amcPage: ProgramPageData = {
  ...training, path: '/training/amc', title: 'Advanced Mountaineering Course',
  intro: 'For BMC graduates ready for multi-day and technical objectives.',
  facts: [{ value: '8', label: 'Lecture modules' }, { value: '4', label: 'Field sessions' }, { value: '1', label: 'Expedition climb' }, { value: '12', label: 'Slots per batch' }],
  sections: [{
    eyebrow: 'Curriculum', title: 'What you will learn.', variant: 'cards',
    items: [
      { title: 'Expedition planning', description: 'Logistics, permits, food planning, and budgeting for multi-day climbs.' },
      { title: 'Advanced navigation', description: 'Off-trail navigation, GPS track planning, and route-finding in poor visibility.' },
      { title: 'Rope work', description: 'Fixed lines, river crossings, and basic rappelling.' },
      { title: 'Weather & terrain', description: 'Reading weather systems, typhoon season planning, and volcanic advisories.' },
      { title: 'Wilderness medicine', description: 'Patient assessment, improvised splints and litters, and evacuation.' },
      { title: 'Expedition climb', description: 'A 3–4 day graduation expedition to Mt. Halcon or Mt. Guiting-Guiting.' },
    ],
  }],
  checklist: { title: 'Who can enroll', items: ['BMC graduate in good standing', 'At least 5 major climbs logged', 'Current first aid certification', 'Endorsement from a team leader', 'Medical certificate', 'Course fee: to be announced'] },
  cta: ask('Ready for more?', 'Send us a message to ask about the next AMC batch.'),
};

const outdoorSkillsPage: ProgramPageData = {
  ...training, path: '/training/outdoor-skills', title: 'Outdoor Skills',
  intro: 'Navigation, camp craft, rope work, and other field skills.',
  facts: [],
  sections: [{
    eyebrow: 'Skills we teach', title: 'Learn by doing.', variant: 'cards',
    items: [
      { title: 'Navigation', description: 'Topographic maps, compass bearings, and GPS apps like Gaia and OsmAnd.' },
      { title: 'Camp craft', description: 'Site selection, weatherproofing, and Leave No Trace camping.' },
      { title: 'Rope work', description: 'Essential knots, anchors, and handlines for steep sections.' },
      { title: 'Trail cooking', description: 'Meal planning, stove safety, and packing food for multi-day climbs.' },
    ],
  }],
  cta: ask('Join a workshop.', 'Send us a message to reserve a slot in the next workshop.'),
};

const firstAidPage: ProgramPageData = {
  ...training, path: '/training/first-aid', title: 'First Aid & BLS',
  intro: 'Delivered with accredited partner trainers. Certificates are valid for two years.',
  facts: [],
  sections: [{
    eyebrow: 'Courses', title: 'First Aid & BLS.', variant: 'cards',
    items: [
      { title: 'Wilderness First Aid (2 days)', description: 'Patient assessment, wound care, fractures, heat and cold injuries, and evacuation decisions far from help.' },
      { title: 'Basic Life Support (1 day)', description: 'CPR, AED use, and choking response for adults and children.' },
      { title: 'First aid refresher (half day, quarterly)', description: 'Hands-on scenario drills for certified members and team leaders.' },
    ],
  }],
  checklist: { title: 'Personal first aid kit', items: ['Elastic bandage and triangular bandage', 'Gauze pads, tape, and adhesive bandages', 'Blister care (moleskin or hydrocolloid)', 'Antiseptic wipes and povidone-iodine', 'Oral rehydration salts', 'Personal medicines and paracetamol', 'Emergency blanket and whistle', 'Gloves and a CPR face shield'] },
  cta: ask('Get certified.', 'Send us a message to join the next first aid or BLS course.'),
};

const leadershipPage: ProgramPageData = {
  ...training, path: '/training/leadership', title: 'Leadership',
  intro: 'Training for team leaders and assistant team leaders.',
  facts: [],
  sections: [
    {
      eyebrow: 'Leadership pathway', title: 'From member to team leader.', variant: 'steps',
      items: [
        { title: 'Sweeper', description: 'Bring up the rear on at least 5 climbs and keep the group together.' },
        { title: 'Assistant team leader', description: 'Co-lead 5 climbs under a senior TL. Complete the TL seminar.' },
        { title: 'Team leader (minor)', description: 'Lead day hikes and overnight climbs after board approval.' },
        { title: 'Team leader (major)', description: 'Lead multi-day climbs after AMC and a SART risk review.' },
      ],
    },
    {
      eyebrow: 'Climb officer guidelines', title: 'Organizing an open climb.', variant: 'cards',
      intro: 'Standards every climb officer follows when planning and running an MMS open climb.',
      items: [
          { title: 'LGU coordination', description: 'Coordinate with the LGU at least 3–4 weeks before the climb. Follow up regularly on the ITI so schedule, logistics, and arrangements stay aligned. All arrangements must be confirmed and agreed upon before the climb, not assumed.' },
          { title: 'Guide and porter assignments', description: 'Arrange a clear 1:1 guide and porter assignment and communicate it to the LGU as early as possible. Porters are not expected to perform guide duties when the roles are assigned separately. Roles and responsibilities are confirmed before the climb.' },
          { title: 'Transparent fees', description: 'Communicate all logistics and fees before the climb: transportation, LGU fees, guide and porter fees, and any additional charges. Confirm excess baggage rates and computation with the LGU in advance. Participants must know exactly what they are paying for and how much to prepare. No surprise charges.' },
          { title: 'Guide and porter payments', description: 'Guide and porter fees are settled after the climb, once services are completed. Funds and arrangements must be ready before the group descends.' },
          { title: 'Traverse climbs', description: 'Coordinate with both the entry and exit LGUs. Some LGUs do not provide assistance outside their jurisdiction, so arrangements at the exit point are confirmed separately.' },
          { title: 'Payment collection', description: 'Collect all participant fees before the climb so transportation and LGU fees are covered up front. The climb budget must be complete before departure so officers can focus on running the event.' },
          { title: 'Pre-climb meeting', description: 'All climb officers must know the ITI, logistics, fees, and safety reminders, and be able to facilitate the pre-climb meeting if the assigned presenter is late or unavailable.' },
          { title: 'Go / no-go check', description: 'Check PAGASA, PHIVOLCS, and LGU advisories 48 hours before and again on the morning of departure. The person who decides to postpone, and how participants are notified, is agreed in advance.' },
          { title: 'Participant screening', description: 'Match participants to the trail class. Waivers, emergency contacts, and medical certificates for major climbs are collected before slots are confirmed, not at the jump-off.' },
          { title: 'Single source of truth', description: 'Share one final ITI, gear list, and fee breakdown in the climb group chat. Changes are updated there and announced so no one works from an outdated version.' },
          { title: 'Emergency plan', description: 'Identify the nearest exit points, hospital, and LGU rescue contacts. Brief SART and leave the ITI with a base contact who has set check-in times.' },
          { title: 'Contingency and wrap-up', description: 'Keep a small buffer in the budget for delays, extra transport, or an added porter. Within a week of the climb, post a short report with the final expense breakdown and lessons learned.' },
      ],
    },
  ],
  checklist: { title: 'What the TL seminar covers', items: ['Pre-climb planning and briefings', 'Group management and pacing', 'Decision-making and turn-around times', 'Incident reporting and SART coordination', 'Working with local guides and LGUs', 'Post-climb reports'] },
  cta: ask('Lead with us.', 'Send us a message to ask about the next TL seminar.'),
};

const safetyPage: ProgramPageData = {
  ...training, path: '/training/safety', title: 'Safety',
  intro: 'Climb safety standards, risk planning, and Leave No Trace.',
  facts: [],
  sections: [{
    eyebrow: 'Safety standards', title: 'How we keep climbs safe.', variant: 'cards',
    items: [
      { title: 'Climb risk review', description: 'Every major climb is reviewed by SART for route, weather, and evacuation options.' },
      { title: 'Turn-around times', description: 'Team leaders set a hard turn-around time. The summit can wait.' },
      { title: 'Buddy system', description: 'Every participant has a buddy. Headcounts at every rest stop.' },
      { title: 'Weather watch', description: 'Climbs are cancelled under PAGASA signal no. 1 or higher on the route.' },
      { title: 'Communications', description: 'Radios on all major climbs; check-ins with base at set times.' },
      { title: 'Leave No Trace', description: 'All seven LNT principles, briefed before every climb.' },
    ],
  }],
  checklist: { title: 'Pre-climb checklist', items: ['Itinerary filed with the Climbs Committee', 'Weather and volcano advisories checked', 'Medical certificates on file (major climbs)', 'Signed waivers for all participants', 'First aid kit and radios packed', 'Emergency contacts shared with base'] },
  blocks: [{ type: 'checklist', eyebrow: 'Leave No Trace', title: 'The 7 LNT principles.', items: leaveNoTrace }],
  cta: ask('Climb safely with us.', 'Questions about a climb’s safety plan? Send us a message.'),
};

export const trainingPages: ProgramPageData[] = [amcPage, outdoorSkillsPage, firstAidPage, leadershipPage, safetyPage];
