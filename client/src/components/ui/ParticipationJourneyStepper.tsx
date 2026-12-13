import { Link } from 'react-router-dom';
const steps = [
  ['Register', '/registration'],
  ['Submit paper', '/submission'],
  ['Review dates', '/dates'],
];
export default function ParticipationJourneyStepper({ currentStep }: { currentStep: 1 | 2 }) {
  return (
    <nav aria-label="Participation steps" className="mx-auto mb-7 max-w-3xl">
      <ol className="relative grid grid-cols-3 before:absolute before:inset-x-[16.67%] before:top-4 before:h-px before:bg-[#CEBA94]">
        {steps.map(([label, to], i) => (
          <li key={to} className="relative">
            <Link
              aria-current={currentStep === i + 1 ? 'step' : undefined}
              to={to}
              className="group flex flex-col items-center gap-2 text-center text-xs font-semibold text-stone-600 hover:underline aria-[current=step]:text-maroon sm:text-sm"
            >
              <span className="grid size-8 place-items-center rounded-full border border-[#CEBA94] bg-white font-mono group-aria-[current=step]:border-maroon group-aria-[current=step]:bg-maroon group-aria-[current=step]:text-white">
                {i + 1}
              </span>
              {label}
            </Link>
          </li>
        ))}
      </ol>
      <p className="mt-3 text-center text-sm text-stone-600">Use your delegate pass ID to submit a paper.</p>
    </nav>
  );
}
