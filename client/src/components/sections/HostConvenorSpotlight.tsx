import { memo } from 'react';
import { Building2, ArrowRight, Phone, Mail } from 'lucide-react';
import Container from '../common/Container';
import { CONVENOR, HOST_INSTITUTION } from '../../utils/constants';

interface HostConvenorSpotlightProps {
  onReadProfile: () => void;
}

const HostConvenorSpotlight = memo(function HostConvenorSpotlight({
  onReadProfile,
}: HostConvenorSpotlightProps) {
  return (
    <section className="relative py-10 sm:py-16 md:py-20 bg-[#FAF8F5] border-b border-[#E7E0D6]">
      <Container className="relative z-10">
        <div className="grid gap-6 sm:gap-8 lg:grid-cols-12 lg:items-center">
          {/* Host Institution Spotlight (7 cols) */}
          <div className="lg:col-span-7 space-y-3 sm:space-y-4">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#7B1123]/25 bg-white px-3.5 py-1 text-xs font-mono text-[#7B1123] shadow-xs">
              <Building2 className="h-3.5 w-3.5" />
              <span>Host Institution Profile</span>
            </div>
            <h2 className="font-heading text-xl sm:text-3xl font-black text-[#1C1917] leading-tight break-words">
              Netaji Subhas Institute of Technology
            </h2>
            <p className="text-xs sm:text-sm text-[#7B1123] font-mono font-semibold">
              Bihta, Patna, Bihar – 801106, India
            </p>
            <p className="text-xs sm:text-sm text-[#57534E] leading-relaxed">
              NSIT Bihta stands as one of Bihar’s preeminent centers for higher technical education and applied engineering. With its proximity to IIT Patna in the educational corridor of Bihta and state-of-the-art facilities, NSIT provides an ideal forum for the 1st National Conference on Emerging Technologies, Innovation and Multidisciplinary Studies.
            </p>

            <div className="pt-2 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={onReadProfile}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-[#7B1123] hover:bg-[#5C1324] px-5 py-3 text-xs font-bold text-white shadow-md transition-all cursor-pointer"
              >
                <span>Read Full College Profile</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Convenor Direct Card (5 cols) */}
          <div className="lg:col-span-5">
            <div className="rounded-2xl sm:rounded-3xl border border-[#BF982E]/40 bg-white p-4 sm:p-6 shadow-xl space-y-3.5 sm:space-y-4">
              <div className="flex items-center justify-between border-b border-[#E7E0D6] pb-3">
                <span className="text-[10px] font-mono uppercase text-[#7B1123] font-bold">
                  Conference Convenorship
                </span>
                <span className="rounded-full bg-[#7B1123]/10 border border-[#7B1123]/30 px-2.5 py-0.5 text-[10px] font-mono text-[#7B1123] font-bold">
                  Point of Contact
                </span>
              </div>

              <div>
                <h3 className="font-heading text-lg sm:text-xl font-bold text-[#1C1917]">
                  {CONVENOR.name}
                </h3>
                <p className="text-xs text-[#BF982E] font-bold mt-0.5">
                  Assistant Professor &amp; Conference Convenor
                </p>
                <p className="text-[11px] text-[#57534E] font-mono mt-0.5">
                  {CONVENOR.title}, {HOST_INSTITUTION.shortName}
                </p>
              </div>

              <div className="space-y-2 pt-2 border-t border-[#E7E0D6] text-xs font-mono">
                <a
                  href={`mailto:${CONVENOR.email}`}
                  className="flex items-center gap-2 rounded-xl border border-[#E7E0D6] bg-[#FAF8F5] px-3.5 py-2 text-[#1C1917] hover:border-[#7B1123] hover:text-[#7B1123] transition-colors"
                >
                  <Mail className="h-3.5 w-3.5 text-[#7B1123] shrink-0" />
                  <span className="truncate">{CONVENOR.email}</span>
                </a>
                <a
                  href={`tel:${CONVENOR.phoneTel}`}
                  className="flex items-center gap-2 rounded-xl border border-[#E7E0D6] bg-[#FAF8F5] px-3.5 py-2 text-[#1C1917] hover:border-[#7B1123] hover:text-[#7B1123] transition-colors"
                >
                  <Phone className="h-3.5 w-3.5 text-[#7B1123] shrink-0" />
                  <span>{CONVENOR.phone}</span>
                </a>
              </div>
            </div>
          </div>
        </div>
      </Container>
    </section>
  );
});

export default HostConvenorSpotlight;
