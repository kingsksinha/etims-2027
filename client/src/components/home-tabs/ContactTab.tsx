import { memo } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight } from 'lucide-react';

interface ContactTabProps {
  convenor: {
    name: string;
    email: string;
    phone: string;
    phoneTel: string;
  };
  onExplore: () => void;
}

const ContactTab = memo(function ContactTab({ convenor, onExplore }: ContactTabProps) {
  return (
    <motion.div
      key="tab-contact"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      transition={{ duration: 0.25 }}
      className="space-y-6"
    >
      <div className="flex items-center justify-between border-b border-border-dark pb-4">
        <div>
          <span className="text-xs font-mono text-cyan uppercase">
            Organizing Secretariat
          </span>
          <h3 className="font-heading text-2xl font-bold text-light-text mt-0.5">
            Contact Secretariat &amp; Helpdesk
          </h3>
        </div>
        <button
          type="button"
          onClick={onExplore}
          className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-primary-teal to-cyan px-4 py-2 text-xs font-bold text-midnight shadow-md glow-cyan-sm cursor-pointer"
        >
          <span>Send an Inquiry</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </div>

      <p className="text-xs sm:text-sm text-secondary-text">
        For inquiries regarding paper submissions, technical tracks, session timing, or campus lodging, contact Convenor <strong>{convenor.name}</strong> at <a href={`mailto:${convenor.email}`} className="text-cyan underline">{convenor.email}</a> or call <a href={`tel:${convenor.phoneTel}`} className="text-cyan underline">{convenor.phone}</a>.
      </p>
    </motion.div>
  );
});

export default ContactTab;
