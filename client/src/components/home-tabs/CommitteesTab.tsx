import { memo } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight } from 'lucide-react';

interface CommitteesTabProps {
  memberCount: number;
  convenor: {
    name: string;
    title: string;
    email: string;
    phone: string;
    phoneTel: string;
    photo?: string;
  };
  onExplore: () => void;
}

const CommitteesTab = memo(function CommitteesTab({ memberCount, convenor, onExplore }: CommitteesTabProps) {
  return (
    <motion.div
      key="tab-committees"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      transition={{ duration: 0.25 }}
      className="space-y-6"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border-dark pb-4">
        <div>
          <span className="text-xs font-mono text-cyan uppercase">
            Brochure Organising Structure
          </span>
          <h3 className="font-heading text-2xl font-bold text-light-text mt-0.5">
            Organising Committee &amp; Advisory Members ({memberCount} Official Members)
          </h3>
        </div>

        <button
          type="button"
          onClick={onExplore}
          className="inline-flex items-center gap-1.5 rounded-xl bg-cyan/15 border border-cyan/40 px-4 py-2 text-xs font-bold text-cyan hover:bg-cyan/25 transition-all cursor-pointer shrink-0"
        >
          <span>View All Committee Members</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Convenor Snapshot */}
      <div className="rounded-2xl border border-cyan/30 bg-midnight/90 p-4 sm:p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 w-full min-w-0">
        <div className="flex items-center gap-3.5 sm:gap-4 w-full min-w-0">
          <div className="h-12 w-12 sm:h-14 sm:w-14 shrink-0 overflow-hidden rounded-xl border border-[#BF982E]/50 bg-white shadow-xs">
            <img
              src={convenor.photo || '/assets/committee/atif-hussain.png'}
              alt={`${convenor.name} - Conference Convenor`}
              loading="lazy"
              decoding="async"
              className="h-full w-full object-cover"
            />
          </div>
          <div className="min-w-0 flex-1">
            <span className="text-[10px] font-mono text-cyan uppercase block">
              Conference Convenor
            </span>
            <h4 className="font-heading text-base sm:text-lg font-bold text-light-text truncate">
              {convenor.name}
            </h4>
            <p className="text-xs text-secondary-text truncate">
              {convenor.title}
            </p>
          </div>
        </div>

        <div className="text-xs font-mono text-left sm:text-right space-y-1 w-full sm:w-auto shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-border-dark/60">
          <a href={`mailto:${convenor.email}`} className="text-cyan block hover:underline whitespace-nowrap">
            {convenor.email}
          </a>
          <a href={`tel:${convenor.phoneTel}`} className="text-light-text block hover:underline whitespace-nowrap">
            {convenor.phone}
          </a>
        </div>
      </div>

      {/* Operational Task Badges */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
        <div className="rounded-xl border border-border-dark bg-midnight p-3">
          <span className="font-mono text-cyan font-bold block">Track 01–08</span>
          <span className="text-secondary-text text-[11px]">8 Thematic Tracks</span>
        </div>
        <div className="rounded-xl border border-border-dark bg-midnight p-3">
          <span className="font-mono text-mint font-bold block">Advisory Board</span>
          <span className="text-secondary-text text-[11px]">IIT &amp; NIT Professors</span>
        </div>
        <div className="rounded-xl border border-border-dark bg-midnight p-3">
          <span className="font-mono text-cyan font-bold block">Hospitality Desk</span>
          <span className="text-secondary-text text-[11px]">Guest House &amp; Catering</span>
        </div>
        <div className="rounded-xl border border-border-dark bg-midnight p-3">
          <span className="font-mono text-mint font-bold block">Student Volunteers</span>
          <span className="text-secondary-text text-[11px]">Every Academic Dept</span>
        </div>
      </div>
    </motion.div>
  );
});

export default CommitteesTab;
