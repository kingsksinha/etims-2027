import { memo } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight } from 'lucide-react';
import OrbitalVenueRadar from '../ui/OrbitalVenueRadar';

interface VenueTabProps {
  onExplore: () => void;
}

const VenueTab = memo(function VenueTab({ onExplore }: VenueTabProps) {
  return (
    <motion.div
      key="tab-venue"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      transition={{ duration: 0.25 }}
      className="space-y-6"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border-dark pb-4">
        <div>
          <span className="text-xs font-mono text-[#7B1123] uppercase tracking-wider font-bold">
            HOST CAMPUS &amp; TRANSIT DIRECTORY
          </span>
          <h3 className="font-heading text-2xl font-bold text-[#1C1917] mt-0.5">
            Netaji Subhas Institute of Technology (NSIT) • Bihta, Patna
          </h3>
        </div>
        <button
          type="button"
          onClick={onExplore}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#7B1123] hover:bg-[#5C1324] px-4 py-2 text-xs font-bold text-white shadow-md transition-colors cursor-pointer self-start sm:self-auto"
        >
          <span>Full Venue Page</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Embedded Interactive Orbital Radar */}
      <OrbitalVenueRadar />
    </motion.div>
  );
});

export default VenueTab;
