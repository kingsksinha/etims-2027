import { useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { ArrowUpRight, Check, ListChecks, X, Download } from 'lucide-react';
import { useSiteConfig } from '../../context/SiteConfigContext';

const key = 'etims2027:checklist:v1';
const steps = [
  ['track', 'Choose a research track', '/tracks'],
  ['register', 'Register for the conference', '/registration#fees'],
  ['pass', 'Save your pass and receipt', '/registration#pass-lookup'],
  ['template', 'Format your manuscript', '/submission?tab=templates#paper-tools'],
  ['paper', 'Submit your paper', '/submission'],
  ['review', 'Check your review status', '/submission?tab=status#paper-tools'],
  ['travel', 'Plan your trip to NSIT', '/venue#travel'],
] as const;
function readPlan() {
  try {
    const data = JSON.parse(localStorage.getItem(key) || '{}');
    return {
      author: data.author !== false,
      done: steps.map(([id]) => id).filter((id) => Array.isArray(data.done) && data.done.includes(id)),
    };
  } catch {
    return { author: true, done: [] as (typeof steps)[number][0][] };
  }
}
export default function ConferencePlan() {
  const dialog = useRef<HTMLDialogElement>(null);
  const [plan, setPlan] = useState(readPlan);
  const [saved, setSaved] = useState(true);
  const { conference, registrationStatus, submissionStatus } = useSiteConfig();
  const visible = steps.filter(([id]) => plan.author || ['register', 'pass', 'travel'].includes(id));
  const count = visible.filter(([id]) => plan.done.includes(id)).length;
  function update(next: typeof plan) {
    setPlan(next);
    try {
      localStorage.setItem(key, JSON.stringify(next));
      setSaved(true);
    } catch {
      setSaved(false);
    }
  }
  return (
    <>
      <button
        className="plan-open"
        aria-haspopup="dialog"
        onClick={() => {
          if (saved) setPlan(readPlan());
          dialog.current?.showModal();
        }}
      >
        <ListChecks size={19} />
        My checklist
      </button>
      {createPortal(
        <dialog
          ref={dialog}
          className="etims-plan"
          aria-labelledby="plan-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) dialog.current?.close();
          }}
        >
          <div>
            <header>
              <button aria-label="Close checklist" onClick={() => dialog.current?.close()}>
                <X size={20} />
              </button>
              <p>
                ETIMS 2027 · {conference.dateDisplay}
                {conference.datesTentative ? ' (tentative)' : ''}
              </p>
              <h2 id="plan-title">My conference checklist</h2>
              <div className="plan-options">
                {[true, false].map((author) => (
                  <button
                    key={String(author)}
                    aria-pressed={plan.author === author}
                    onClick={() => update({ ...plan, author })}
                  >
                    {author ? 'Present a paper' : 'Attend only'}
                  </button>
                ))}
              </div>
            </header>
            <section>
              <div className="plan-meter" aria-live="polite">
                <progress value={count} max={visible.length} />
                {count} of {visible.length} done
              </div>
              <ul>
                {visible.map(([id, title, path]) => {
                  const checked = plan.done.includes(id);
                  const status =
                    id === 'register' ? registrationStatus : id === 'paper' ? submissionStatus : null;
                  const label =
                    status && !status.isOpen
                      ? (id === 'paper' ? 'Submission' : 'Registration') + ' · ' + status.label
                      : title;
                  return (
                    <li key={id}>
                      <label>
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            update({
                              ...plan,
                              done: checked ? plan.done.filter((i) => i !== id) : [...plan.done, id],
                            })
                          }
                        />
                        <span>{checked && <Check size={15} />}</span>
                        {label}
                      </label>
                      <Link to={path} aria-label={'Open ' + label} onClick={() => dialog.current?.close()}>
                        <ArrowUpRight size={19} />
                      </Link>
                    </li>
                  );
                })}
              </ul>
              <p>
                {saved
                  ? 'Your ticks are saved in this browser.'
                  : 'Browser storage is unavailable. Ticks last until you leave this page.'}{' '}
                Ticking a box only tracks your progress.
              </p>
              <a href="/NSIT_Conference_Brochure_Final.pdf" target="_blank" rel="noopener noreferrer">
                <Download size={16} /> Conference brochure (PDF)
              </a>
            </section>
          </div>
        </dialog>,
        document.body,
      )}
    </>
  );
}
