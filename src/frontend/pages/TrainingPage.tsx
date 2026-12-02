import TrainingSessions from '../components/TrainingSessions';
import { trainingPages } from '../data/trainingPages';
import ProgramPage from './ProgramPage';

// AMC, Outdoor Skills, First Aid, Leadership, Safety: program layout, loaded on demand (initialJs budget).
export default function TrainingPage({ path }: { path: string }) {
  const page = trainingPages.find((p) => p.path === path);
  return page ? <ProgramPage page={page}><TrainingSessions course={path.split('/').pop() ?? ''} /></ProgramPage> : null;
}
