import { Link } from 'react-router-dom';
import { CreditCard, FileText, ShieldCheck, ArrowRight } from 'lucide-react';

interface ParticipationJourneyStepperProps {
  currentStep: 1 | 2;
}

const STEPS = [
  {
    num: 1,
    title: 'Register & Get Pass ID',
    desc: 'Choose your delegate category, verify email via OTP, and pay fee to receive your ETIMS27 Pass ID.',
    to: '/registration',
    cta: 'Go to Registration',
    icon: CreditCard,
  },
  {
    num: 2,
    title: 'Submit Manuscript',
    desc: 'Enter your Delegate Pass ID on the Submission Portal to auto-fill author details and upload PDF/DOCX.',
    to: '/submission',
    cta: 'Go to Submission',
    icon: FileText,
  },
  {
    num: 3,
    title: 'Screening & Peer Review',
    desc: 'Track plagiarism screening (<15% similarity) and double-blind peer review decisions online.',
    to: '/dates',
    cta: 'View Milestones',
    icon: ShieldCheck,
  },
] as const;

export default function ParticipationJourneyStepper({ currentStep }: ParticipationJourneyStepperProps) {
  return (
    <div className="mt-8 rounded-2xl border border-[#E7E0D6] bg-white p-4 sm:p-5 shadow-xs">
      <div className="flex items-center justify-between gap-2 mb-3">
        <span className="font-mono text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-[#7B1123]">
          How ETIMS 2027 Participation Works
        </span>
        <span className="text-[11px] text-[#57534E] hidden sm:inline">
          Register first to unlock manuscript submission
        </span>
      </div>

      <div className="grid gap-3 md:grid-cols-3">
        {STEPS.map((step) => {
          const Icon = step.icon;
          const isCurrent = step.num === currentStep;
          return (
            <div
              key={step.num}
              className={`rounded-xl border p-3.5 flex flex-col justify-between gap-2 transition-colors ${
                isCurrent
                  ? 'border-[#7B1123]/35 bg-[#7B1123]/[0.03]'
                  : 'border-[#E7E0D6] bg-[#FAF8F5]/70'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-mono text-[10px] font-bold ${
                      isCurrent
                        ? 'bg-[#7B1123] text-white'
                        : 'bg-white border border-[#E7E0D6] text-[#57534E]'
                    }`}
                  >
                    <Icon className="h-3 w-3" />
                    <span>STEP 0{step.num}</span>
                  </span>
                  {isCurrent && (
                    <span className="text-[10px] font-mono font-bold text-[#7B1123]">Current</span>
                  )}
                </div>
                <h3 className="font-heading text-sm font-bold text-[#1C1917]">{step.title}</h3>
                <p className="mt-1 text-[11.5px] text-[#57534E] leading-relaxed">{step.desc}</p>
              </div>

              {!isCurrent && (
                <Link
                  to={step.to}
                  className="inline-flex items-center gap-1 text-[11px] font-mono font-bold text-[#7B1123] hover:underline pt-1"
                >
                  <span>{step.cta}</span>
                  <ArrowRight className="h-3 w-3" />
                </Link>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
