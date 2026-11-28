import { memo } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight } from 'lucide-react';

interface SubmissionTabProps {
  onExplore: () => void;
}

const SubmissionTab = memo(function SubmissionTab({ onExplore }: SubmissionTabProps) {
  return (
    <motion.div
      key="tab-submission"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      transition={{ duration: 0.25 }}
      className="space-y-6"
    >
      <div className="flex items-center justify-between border-b border-border-dark pb-4">
        <div>
          <span className="text-xs font-mono text-cyan uppercase">
            Call for Manuscripts
          </span>
          <h3 className="font-heading text-2xl font-bold text-light-text mt-0.5">
            Author Guidelines &amp; Plagiarism Policy
          </h3>
        </div>
        <button
          type="button"
          onClick={onExplore}
          className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-primary-teal to-cyan px-4 py-2 text-xs font-bold text-midnight shadow-md glow-cyan-sm cursor-pointer"
        >
          <span>Author Guidelines</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="grid gap-3 sm:grid-cols-3 text-xs">
        <div className="rounded-2xl border border-border-dark bg-midnight p-4 space-y-1">
          <span className="font-mono text-cyan font-bold block">Double-Blind</span>
          <p className="text-light-text font-semibold">Peer Review</p>
          <p className="text-secondary-text text-[11px]">Strict author masking during technical evaluation</p>
        </div>
        <div className="rounded-2xl border border-border-dark bg-midnight p-4 space-y-1">
          <span className="font-mono text-mint font-bold block">&lt; 15%</span>
          <p className="text-light-text font-semibold">Similarity Limit</p>
          <p className="text-secondary-text text-[11px]">Enforced via automated anti-plagiarism screening</p>
        </div>
        <div className="rounded-2xl border border-border-dark bg-midnight p-4 space-y-1">
          <span className="font-mono text-cyan font-bold block">IEEE/Springer</span>
          <p className="text-light-text font-semibold">Format Compliance</p>
          <p className="text-secondary-text text-[11px]">Two-column standard 6 to 8 pages manuscript</p>
        </div>
      </div>
    </motion.div>
  );
});

export default SubmissionTab;
