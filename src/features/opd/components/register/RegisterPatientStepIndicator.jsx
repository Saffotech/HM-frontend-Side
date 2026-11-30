import { Check } from 'lucide-react';

const STEPS = ['form', 'bill', 'success'];
const LABELS = ['Details & Slot', 'Payment', 'Done'];

export default function RegisterPatientStepIndicator({ stage }) {
  const current = Math.max(0, STEPS.indexOf(stage));

  return (
    <ol className="register-steps" aria-label="Registration progress">
      {STEPS.map((stepId, index) => {
        const state = index < current ? 'done' : index === current ? 'active' : 'upcoming';
        return (
          <li
            key={stepId}
            className={`register-step register-step--${state}`}
            aria-current={state === 'active' ? 'step' : undefined}
          >
            <span className="register-step__marker" aria-hidden>
              {state === 'done' ? <Check size={13} strokeWidth={2.75} /> : index + 1}
            </span>
            <span className="register-step__label">{LABELS[index]}</span>
          </li>
        );
      })}
    </ol>
  );
}
