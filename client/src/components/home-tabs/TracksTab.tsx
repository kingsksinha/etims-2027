import { memo, type CSSProperties } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight } from 'lucide-react';

interface TrackItem {
  id: string;
  number: string;
  title: string;
  tagline: string;
  color: string;
}

interface TracksTabProps {
  tracks: TrackItem[];
  onExplore: () => void;
}

const TracksTab = memo(function TracksTab({ tracks, onExplore }: TracksTabProps) {
  return (
    <motion.div
      key="tab-tracks"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      transition={{ duration: 0.25 }}
      className="space-y-6"
    >
      <div className="flex items-center justify-between border-b border-border-dark pb-4">
        <div>
          <span className="text-xs font-mono text-cyan uppercase">
            Thematic Research Areas
          </span>
          <h3 className="font-heading text-2xl font-bold text-light-text mt-0.5">
            Eight Official Research Tracks
          </h3>
        </div>
        <button
          type="button"
          onClick={onExplore}
          className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-primary-teal to-cyan px-4 py-2 text-xs font-bold text-midnight shadow-md glow-cyan-sm cursor-pointer"
        >
          <span>Explore Tracks</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {tracks.map((tr) => (
          <div
            key={tr.id}
            style={{ '--track-color': tr.color } as CSSProperties}
            className="group rounded-2xl border border-border-dark bg-midnight/80 p-4 space-y-1.5 transition-all duration-300 hover:border-[var(--track-color)] hover:shadow-[0_8px_24px_-8px_var(--track-color)]"
          >
            <span className="text-[10px] font-mono text-cyan uppercase font-bold transition-colors group-hover:text-[var(--track-color)]">
              {tr.number}
            </span>
            <h4 className="font-heading text-sm font-bold text-light-text transition-colors group-hover:text-[var(--track-color)]">
              {tr.title}
            </h4>
            <p className="text-[11px] text-secondary-text line-clamp-2">
              {tr.tagline}
            </p>
          </div>
        ))}
      </div>
    </motion.div>
  );
});

export default TracksTab;
