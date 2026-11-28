import { memo } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight } from 'lucide-react';

interface RegistrationTabProps {
  onExplore: () => void;
}

const RegistrationTab = memo(function RegistrationTab({ onExplore }: RegistrationTabProps) {
  return (
    <motion.div
      key="tab-registration"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      transition={{ duration: 0.25 }}
      className="space-y-6"
    >
      <div className="flex items-center justify-between border-b border-border-dark pb-4">
        <div>
          <span className="text-xs font-mono text-cyan uppercase">
            Delegate Registration
          </span>
          <h3 className="font-heading text-2xl font-bold text-light-text mt-0.5">
            Participation Categories &amp; Inclusions
          </h3>
        </div>
        <button
          type="button"
          onClick={onExplore}
          className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-primary-teal to-cyan px-4 py-2 text-xs font-bold text-midnight shadow-md glow-cyan-sm cursor-pointer"
        >
          <span>Registration Details</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </div>

      <p className="text-xs sm:text-sm text-secondary-text">
        Registration includes conference access, kit, high teas, networking lunches, presentation slot, and proceedings publication. Categories cover Academicians, Research Scholars, UG Students, and Industry Delegates.
      </p>
    </motion.div>
  );
});

export default RegistrationTab;
