import { memo } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight } from 'lucide-react';

interface DatesTabProps {
  dateDisplay: string;
  onExplore: () => void;
}

const DatesTab = memo(function DatesTab({ dateDisplay, onExplore }: DatesTabProps) {
  return (
    <motion.div
      key="tab-dates"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      transition={{ duration: 0.25 }}
      className="space-y-6"
    >
      <div className="flex items-center justify-between border-b border-border-dark pb-4">
        <div>
          <span className="text-xs font-mono text-cyan uppercase">
            Summit Schedule
          </span>
          <h3 className="font-heading text-2xl font-bold text-light-text mt-0.5">
            Confirmed Conference Schedule
          </h3>
        </div>
        <button
          type="button"
          onClick={onExplore}
          className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-primary-teal to-cyan px-4 py-2 text-xs font-bold text-midnight shadow-md glow-cyan-sm cursor-pointer"
        >
          <span>View Full Timeline</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="rounded-2xl border border-cyan/40 bg-midnight p-6 text-center space-y-2">
        <span className="text-xs font-mono text-mint uppercase font-semibold">
          Confirmed Official Summit Days
        </span>
        <h4 className="font-heading text-3xl sm:text-4xl font-black text-light-text text-glow-cyan">
          {dateDisplay}
        </h4>
        <p className="text-xs text-secondary-text">
          In-Person Technical Sessions, Keynotes &amp; Exhibition at NSIT Bihta, Patna
        </p>
      </div>
    </motion.div>
  );
});

export default DatesTab;
