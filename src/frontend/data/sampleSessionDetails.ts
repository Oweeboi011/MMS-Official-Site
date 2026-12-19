// SAMPLE text for the planned BMCM sessions (owner, 2026-12-03: "add some sample data for now"). Not MMS fact:
// shown under a sample note, and pre-filled when an officer first edits the session, until its real details are published.
interface Detail { activities: string; expectations: string; needs: string; itinerary?: string }

const PUNCTUAL = 'Come on time, sign the attendance sheet and follow the facilitators’ instructions.';
const DAY_HIKE = 'Day pack, 2 L water, trail food, rain gear, headlamp, first aid kit, ID';
const OVERNIGHT = `${DAY_HIKE}, tent or shelter, sleeping bag, cooking set, change of clothes`;
// Overnight training hike outline; no times, the training team sets them.
const plan = (activity: string) => JSON.stringify([
  ['Day 1', 'Assembly and travel to the jump-off'], ['Day 1', 'Registration and briefing at the jump-off'], ['Day 1', 'Trek to camp'],
  ['Day 1', 'Set up camp'], ['Day 1', activity], ['Day 1', 'Dinner, then socials'], ['Day 2', 'Breakfast and break camp'],
  ['Day 2', 'Descend to the jump-off'], ['Day 2', 'Wash up and debrief'], ['Day 2', 'Travel back'],
].map(([day, a]) => ({ day, time: '', activity: a })));

export const SAMPLE_SESSION_DETAILS: Record<string, Detail> = {
  'BMCM Orientation': {
    activities: 'Meet the training team, go through the course schedule, requirements and fees, and the MMS code of conduct.',
    expectations: `${PUNCTUAL} Bring questions about the schedule and requirements.`,
    needs: 'Valid ID\nPen and notebook\nFilled-out application form',
  },
  'Basic Mountaineering Course Proper': {
    activities: 'Lectures on trail safety, Leave No Trace, gear and packing, camp craft, navigation basics and outdoor first aid, with hands-on stations.',
    expectations: `${PUNCTUAL} Stay for both days and take part in every station.`,
    needs: OVERNIGHT.replace(/, /g, '\n'),
  },
  'Basic Life Support (BLS) and First Aid Response': {
    activities: 'CPR and BLS drills, wound care, splinting and improvised carries, run by first aid trainers.',
    expectations: PUNCTUAL,
    needs: 'Comfortable clothes\nWater and snacks\nPen and notebook',
  },
  'First Minor Training Hike, Map Reading, Orienteering, and Team Building': {
    activities: 'An overnight minor climb with map and compass exercises, a short orienteering course and team activities at camp.',
    expectations: `${PUNCTUAL} Hike with your team and finish the orienteering course.`,
    needs: `${OVERNIGHT}, compass`.replace(/, /g, '\n'),
    itinerary: plan('Map reading, orienteering and team building'),
  },
  'Second Minor Training Hike and Cook Fest': {
    activities: 'An overnight minor climb; each team plans, cooks and presents a trail meal at camp.',
    expectations: `${PUNCTUAL} Plan your team’s menu and share the load.`,
    needs: `${OVERNIGHT}, team ingredients`.replace(/, /g, '\n'),
    itinerary: plan('Cook Fest: each team cooks and presents its trail meal'),
  },
  'Third Minor Training Hike and Night Trek': {
    activities: 'An overnight minor climb with a guided night trek and headlamp discipline.',
    expectations: `${PUNCTUAL} Keep with your buddy on the night trek.`,
    needs: `${OVERNIGHT}, spare batteries`.replace(/, /g, '\n'),
    itinerary: plan('Night trek with the training team'),
  },
  'Indoor Wall Climb': {
    activities: 'Harness fitting, knots, belay practice and top-rope climbs at an indoor wall.',
    expectations: `${PUNCTUAL} Climb only when a facilitator has checked your knot and belay.`,
    needs: 'Comfortable clothes\nWater',
  },
  'First Major Training Hike': {
    activities: 'A longer climb that puts the minor hikes together: pacing, packing, camp and leave-no-trace practice.',
    expectations: PUNCTUAL,
    needs: OVERNIGHT.replace(/, /g, '\n'),
    itinerary: plan('Camp and Leave No Trace practice'),
  },
  'Outdoor Rappelling and Rock Climb': {
    activities: 'Rappelling and top-rope rock climbing outdoors under the training team.',
    expectations: PUNCTUAL,
    needs: `${DAY_HIKE}, gloves`.replace(/, /g, '\n'),
  },
  'Second Major Training Hike': {
    activities: 'The last major climb of the course, led more by trainees with the training team watching.',
    expectations: `${PUNCTUAL} Take a team role (lead, sweep, cook, navigator).`,
    needs: OVERNIGHT.replace(/, /g, '\n'),
    itinerary: plan('Trainee-led camp tasks with the training team watching'),
  },
  'BMCM Graduation Program and Rites': {
    activities: 'Graduation program and rites for the batch.',
    expectations: 'Complete the course requirements before graduation.',
    needs: 'To be announced by the training team',
  },
};
