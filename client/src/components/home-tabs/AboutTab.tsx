import { memo } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight } from 'lucide-react';

interface AboutTabProps {
  institutionName: string;
  onExplore: () => void;
}

const AboutTab = memo(function AboutTab({ institutionName, onExplore }: AboutTabProps) {
  return (
    <motion.div
      key="tab-about"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      transition={{ duration: 0.25 }}
      className="grid gap-5 sm:gap-8 lg:grid-cols-12 lg:items-center"
    >
      <div className="lg:col-span-7 space-y-3 sm:space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full bg-[#7B1123]/10 border border-[#7B1123]/25 px-3 py-0.5 text-xs font-mono font-bold text-[#7B1123]">
            Host Academic Institution
          </span>
          <span className="text-xs font-mono text-[#BF982E] font-bold">Bihta, Patna</span>
        </div>

        <h3 className="font-heading text-xl sm:text-2xl md:text-3xl font-black text-[#1C1917] leading-tight break-words">
          {institutionName}
        </h3>

        <p className="text-xs sm:text-sm text-[#57534E] leading-relaxed">
          Approved by AICTE and affiliated to BEU / AKU, NSIT Bihta is situated in the national education hub of Bihta (near IIT Patna and NH-922). The campus features 5 engineering departments, smart AC auditoriums, computing centers, and central library resources.
        </p>

        {/* Responsive phone-friendly metrics grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 sm:gap-2.5 pt-1">
          <div className="rounded-xl border border-[#E7E0D6] bg-[#FAF8F5] p-2.5 text-center">
            <span className="font-mono text-[#7B1123] font-black text-sm sm:text-base block">9.2 Acres</span>
            <span className="text-[10px] sm:text-[11px] text-[#57534E] font-medium">Lush Campus</span>
          </div>
          <div className="rounded-xl border border-[#E7E0D6] bg-[#FAF8F5] p-2.5 text-center">
            <span className="font-mono text-[#BF982E] font-black text-sm sm:text-base block">7 Depts</span>
            <span className="text-[10px] sm:text-[11px] text-[#57534E] font-medium">Tech &amp; Mgmt</span>
          </div>
          <div className="col-span-2 sm:col-span-1 rounded-xl border border-[#E7E0D6] bg-[#FAF8F5] p-2.5 text-center">
            <span className="font-mono text-[#7B1123] font-black text-sm sm:text-base block">AICTE &amp; BEU</span>
            <span className="text-[10px] sm:text-[11px] text-[#57534E] font-medium">Approved &amp; Affiliated</span>
          </div>
        </div>

        <div className="pt-2">
          <button
            type="button"
            onClick={onExplore}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-[#7B1123] hover:bg-[#5C1324] px-5 py-3 text-xs font-bold text-white shadow-md transition-all cursor-pointer"
          >
            <span>Explore College Profile &amp; Facilities</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="lg:col-span-5">
        <div className="overflow-hidden rounded-2xl border border-[#E7E0D6] bg-[#FAF8F5] p-1.5 sm:p-2">
          <img
            src="/assets/nsit-building-real.jpg"
            alt="Netaji Subhas Institute of Technology (NSIT) Bihta Campus Building"
            loading="lazy"
            decoding="async"
            className="h-48 sm:h-64 w-full object-cover rounded-xl"
          />
          <div className="p-2 text-center text-[11px] text-[#57534E] font-mono">
            Netaji Subhas Institute of Technology &bull; Bihta Campus
          </div>
        </div>
      </div>
    </motion.div>
  );
});

export default AboutTab;
