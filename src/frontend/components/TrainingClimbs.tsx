import { useClimbSchedule } from '../services/useSiteData';
import { ClimbList } from './OpenClimbs';
import Skeleton from './Skeleton';

// BMCM training climbs (type Training): listed here instead of Open Climbs; MMS members only.
export default function TrainingClimbs() {
  const { upcoming, completed, loading } = useClimbSchedule(null, 'training');
  return (
    <section className="section open-climbs" id="training-climbs">
      <div className="shell">
        <div className="section-head">
          <div><div className="eyebrow" style={{ color: '#f2d65d' }}>BMCM · MMS members only</div><h2>Training climbs.</h2></div>
          <p>Climbs that are part of the course. Open a climb for what trainees will do and what is expected of them.</p>
        </div>
        {loading ? <Skeleton label="Loading climbs…" /> : <ClimbList climbs={upcoming} empty="No training climbs posted yet." />}
        {completed.length > 0 && <><h3 className="event-subhead">Done this year</h3><ClimbList climbs={completed} empty="" /></>}
      </div>
    </section>
  );
}
