import type { JourneyStep } from '../data/content';

// Numbered step cards (How to join, guest steps).
export default function Steps({ steps }: { steps: JourneyStep[] }) {
  return (
    <ol className="steps">
      {steps.map((step) => (
        <li className="step" key={`${step.tag}-${step.title}`}>
          <span className="step-num">{step.tag}</span>
          <h3>{step.title}</h3>
          <p>{step.description}</p>
        </li>
      ))}
    </ol>
  );
}
