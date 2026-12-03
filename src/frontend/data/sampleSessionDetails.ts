// SAMPLE text for the planned BMCM sessions (owner, 2026-12-03: "add some sample data for now"). Not MMS fact:
// shown under a sample note until officers publish the session with its real details. Loads with the session page only.
interface Detail { activities: string; expectations: string; needs: string }

const PUNCTUAL = 'Come on time, sign the attendance sheet and follow the facilitators’ instructions.';
const DAY_HIKE = 'Day pack, 2 L water, trail food, rain gear, headlamp, first aid kit, ID';
const OVERNIGHT = `${DAY_HIKE}, tent or shelter, sleeping bag, cooking set, change of clothes`;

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
    expectations: `${PUNCTUAL} Expect a short practical check at the end.`,
    needs: 'Comfortable clothes\nWater and snacks\nPen and notebook',
  },
  'First Minor Training Hike, Map Reading, Orienteering, and Team Building': {
    activities: 'An overnight minor climb with map and compass exercises, a short orienteering course and team activities at camp.',
    expectations: `${PUNCTUAL} Hike with your team and finish the orienteering course.`,
    needs: `${OVERNIGHT}, compass`.replace(/, /g, '\n'),
  },
  'Second Minor Training Hike and Cook Fest': {
    activities: 'An overnight minor climb; each team plans, cooks and presents a trail meal at camp.',
    expectations: `${PUNCTUAL} Plan your team’s menu and share the load.`,
    needs: `${OVERNIGHT}, team ingredients`.replace(/, /g, '\n'),
  },
  'Third Minor Training Hike and Night Trek': {
    activities: 'An overnight minor climb with a guided night trek and headlamp discipline.',
    expectations: `${PUNCTUAL} Keep with your buddy on the night trek.`,
    needs: `${OVERNIGHT}, spare batteries`.replace(/, /g, '\n'),
  },
  'Indoor Wall Climb': {
    activities: 'Harness fitting, knots, belay practice and top-rope climbs at an indoor wall.',
    expectations: `${PUNCTUAL} Climb only when a facilitator checks your knot and belay.`,
    needs: 'Comfortable clothes\nWater\nWall fee (to be announced)',
  },
  'First Major Training Hike': {
    activities: 'A longer climb that puts the minor hikes together: pacing, packing, camp and leave-no-trace practice.',
    expectations: `${PUNCTUAL} Finish the minor hikes first.`,
    needs: OVERNIGHT.replace(/, /g, '\n'),
  },
  'Outdoor Rappelling and Rock Climb': {
    activities: 'Rappelling and top-rope rock climbing outdoors under the training team.',
    expectations: `${PUNCTUAL} Pass the indoor wall session first.`,
    needs: `${DAY_HIKE}, gloves`.replace(/, /g, '\n'),
  },
  'Second Major Training Hike': {
    activities: 'The last major climb of the course, led more by trainees with the training team watching.',
    expectations: `${PUNCTUAL} Take a team role (lead, sweep, cook, navigator).`,
    needs: OVERNIGHT.replace(/, /g, '\n'),
  },
  'BMCM Graduation Program and Rites': {
    activities: 'Graduation program and rites for the batch.',
    expectations: 'Complete the course requirements before graduation.',
    needs: 'To be announced by the training team',
  },
};
