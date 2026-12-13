import { useState } from 'react';
import {
  Calendar,
  ArrowRight,
  Download,
  Info,
  Megaphone,
  FileText,
  Users,
  CheckCircle2,
  Camera,
  CreditCard,
  Clock,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import Container from '../components/common/Container';
import CountdownTimer from '../components/ui/CountdownTimer';
import { type TimelineItem } from '../utils/constants';
import { useSiteConfig } from '../context/SiteConfigContext';
import { downloadCalendarIcs } from '../utils/calendar';

function getPhaseIcon(phase: string) {
  const p = phase.toLowerCase();
  if (p.includes('announcement') || p.includes('cfp')) return Megaphone;
  if (p.includes('submission')) return FileText;
  if (p.includes('review')) return Users;
  if (p.includes('acceptance') || p.includes('decision')) return CheckCircle2;
  if (p.includes('camera')) return Camera;
  if (p.includes('registration')) return CreditCard;
  return Calendar;
}

export default function DatesPage() {
  const [nowMs] = useState(() => Date.now());
  const { conference: CONFERENCE, timeline: CONFERENCE_TIMELINE } = useSiteConfig();

  const downloadCalendarEvent = () => {
    downloadCalendarIcs({
      uid: 'etims-2027-inauguration',
      startUtc: '20270723T033000Z',
      endUtc: '20270724T123000Z',
      summary: 'ETIMS 2027 - 1st National Conference at NSIT Bihta',
      description:
        '1st National Conference on Emerging Technologies, Innovation and Multidisciplinary Studies hosted at Netaji Subhas Institute of Technology, Bihta, Patna.',
      location: 'Netaji Subhas Institute of Technology, Bihta, Patna, Bihar, India',
      filename: 'ETIMS-2027-Conference.ics',
    });
  };

  const downloadMilestoneIcs = (idx: number, milestone: string, dateRaw: string, note: string) => {
    const slug = milestone.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 32);
    downloadCalendarIcs({
      uid: `etims-2027-milestone-${idx + 1}-${slug}`,
      dateIso: dateRaw,
      summary: `ETIMS 2027: ${milestone}`,
      description: `${note} | Netaji Subhas Institute of Technology (NSIT), Bihta, Patna.`,
      location: 'Netaji Subhas Institute of Technology, Bihta, Patna, Bihar, India',
      filename: `ETIMS-2027-${slug}.ics`,
    });
  };

  return (
    <div className="relative min-h-screen bg-[#FAF8F5] text-[#1C1917] py-10 sm:py-14">
      <Container>
        <div className="mb-6 sm:mb-8">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#7B1123]/30 bg-[#7B1123]/10 px-4 py-1.5 text-xs font-mono font-semibold text-[#7B1123]">
              <Calendar className="h-3.5 w-3.5" />
              <span>Official Conference Timetable</span>
            </div>
            <div className="inline-flex items-center gap-2 rounded-xl bg-white/80 backdrop-blur-md border border-[#E7E0D6] px-3.5 py-1.5 text-xs text-[#57534E] shadow-xs">
              <Info className="h-3.5 w-3.5 text-[#7B1123] shrink-0" />
              <span>{CONFERENCE.datesTentativeNote}</span>
            </div>
          </div>

          <h1 className="font-heading text-3xl sm:text-4xl md:text-5xl font-black tracking-tight text-[#1C1917]">
            Important Dates &amp; <span className="text-[#7B1123]">Milestones</span>
          </h1>
          <p className="mt-2.5 max-w-3xl text-sm sm:text-base text-[#57534E] leading-relaxed">
            Mark your academic calendar for the 1st National Conference on Emerging Technologies, Innovation and Multidisciplinary Studies at NSIT Bihta, Patna.
          </p>
        </div>

        {/* Confirmed Summit Dates Hero Card with Integrated Countdown */}
        <div className="rounded-3xl bg-white/80 backdrop-blur-md border border-white/20 p-6 sm:p-8 shadow-lg">
          <div className="grid gap-6 lg:grid-cols-2 lg:items-center">
            {/* Left Side: Dates, Description & ICS */}
            <div className="space-y-3 lg:pr-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-[#7B1123]/10 border border-[#7B1123]/25 px-3 py-0.5 text-xs font-mono font-bold text-[#7B1123]">
                  Conference Dates ({CONFERENCE.datesTentativeLabel})
                </span>
                <span className="text-xs font-mono text-[#BF982E] font-bold uppercase">
                  Official In-Person Summit
                </span>
              </div>
              <h2 className="font-heading text-3xl sm:text-4xl font-extrabold text-[#7B1123]">
                {CONFERENCE.dateDisplay}
              </h2>
              <p className="text-xs sm:text-sm text-[#57534E] leading-relaxed">
                Technical oral paper sessions, plenary keynotes, and academic exhibitions hosted on campus at Netaji Subhas Institute of Technology, Bihta, Patna, Bihar.
              </p>

              <div className="pt-1.5">
                <button
                  type="button"
                  onClick={downloadCalendarEvent}
                  className="inline-flex items-center gap-2 rounded-xl border border-[#7B1123] bg-white px-4 py-2.5 text-xs font-bold text-[#7B1123] hover:bg-[#7B1123] hover:text-white transition-all duration-300 cursor-pointer shadow-xs"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Download .ICS Calendar Event</span>
                </button>
              </div>
            </div>

            {/* Right Side: Integrated Countdown separated by subtle divider */}
            <div className="pt-5 border-t border-[#E7E0D6] lg:pt-0 lg:border-t-0 lg:border-l lg:border-[#E7E0D6] lg:pl-8">
              <span className="text-xs font-mono text-[#7B1123] font-semibold uppercase tracking-wider block mb-3 text-center">
                Countdown to ETIMS 2027 Inauguration
              </span>
              <CountdownTimer targetDate={CONFERENCE.countdownTarget} />
            </div>
          </div>
        </div>

        {/* Subtle Section Transition Divider */}
        <div
          aria-hidden="true"
          className="my-8 sm:my-10 h-px w-full bg-gradient-to-r from-transparent via-[#BF982E]/50 to-transparent"
        />

        {/* Milestone Timeline Grid */}
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <h3 className="font-heading text-xl font-bold text-[#1C1917]">
              Submission &amp; Review Timeline (Official)
            </h3>
            <span className="rounded-full bg-[#7B1123]/10 border border-[#7B1123]/20 px-3 py-1 font-mono text-xs text-[#7B1123] font-bold">
              {CONFERENCE_TIMELINE.length} Key Milestones
            </span>
          </div>

          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {CONFERENCE_TIMELINE.map((item: TimelineItem, idx) => {
              const PhaseIcon = getPhaseIcon(item.phase);
              const isMaroonPhase = idx % 2 === 0;
              const isCompleted = item.dateRaw ? new Date(item.dateRaw).getTime() < nowMs : false;

              return (
                <div
                  key={idx}
                  className={`rounded-3xl p-6 bg-white/80 backdrop-blur-md border border-[#E7E0D6] border-l-4 ${
                    isMaroonPhase ? 'border-l-[#7B1123]' : 'border-l-[#BF982E]'
                  } shadow-md hover:-translate-y-1 hover:shadow-xl transition-all duration-300 flex flex-col justify-between`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 border-b border-[#E7E0D6] pb-3">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
                            isMaroonPhase
                              ? 'bg-[#7B1123]/10 text-[#7B1123]'
                              : 'bg-[#BF982E]/15 text-[#8C6D1F]'
                          }`}
                        >
                          <PhaseIcon className="h-3.5 w-3.5" />
                        </span>
                        <span className="text-[10px] font-mono uppercase tracking-wider text-[#57534E] font-bold truncate">
                          {item.phase}
                        </span>
                      </div>

                      <span className="rounded-full bg-[#7B1123]/10 text-[#7B1123] font-mono px-2.5 py-0.5 text-[10px] font-bold shrink-0">
                        Milestone 0{idx + 1}
                      </span>
                    </div>

                    <h4 className="font-heading text-base font-bold text-[#1C1917] mt-3">
                      {item.milestone}
                    </h4>

                    <div className="mt-3 rounded-xl border border-[#E7E0D6] bg-[#FAF8F5] p-3 flex items-center justify-between gap-2">
                      <div>
                        <span className="text-[10px] font-mono text-[#BF982E] font-bold uppercase block">
                          Official Date
                        </span>
                        <p className="font-heading text-base font-extrabold text-[#7B1123] mt-0.5">
                          {item.statusText}
                        </p>
                      </div>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[9.5px] font-mono font-bold border ${
                          isCompleted
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : 'bg-amber-50 text-amber-800 border-amber-200'
                        }`}
                      >
                        {isCompleted ? (
                          <CheckCircle2 className="h-2.5 w-2.5" />
                        ) : (
                          <Clock className="h-2.5 w-2.5" />
                        )}
                        <span>{isCompleted ? 'Completed' : 'Upcoming'}</span>
                      </span>
                    </div>

                    <p className="mt-3 text-xs text-[#57534E] leading-snug">
                      {item.note}
                    </p>
                  </div>

                  {item.dateRaw && (
                    <button
                      type="button"
                      onClick={() => downloadMilestoneIcs(idx, item.milestone, item.dateRaw as string, item.note)}
                      className="mt-4 self-start inline-flex items-center gap-1.5 rounded-lg border border-[#E7E0D6] bg-white hover:border-[#7B1123]/40 hover:text-[#7B1123] px-3 py-1.5 text-[11px] font-mono font-bold text-[#57534E] transition-colors cursor-pointer"
                    >
                      <Download className="h-3 w-3" />
                      <span>Add Milestone (.ics)</span>
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Tentative 2-Day Program Schedule */}
        <div className="mt-10 rounded-3xl border border-[#E7E0D6] bg-white p-6 sm:p-8 shadow-sm space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E7E0D6] pb-3">
            <div>
              <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#7B1123]">
                Conference Program Outline
              </span>
              <h3 className="font-heading text-xl font-bold text-[#1C1917] mt-0.5">
                Tentative 2-Day Schedule (23–24 July 2027)
              </h3>
            </div>
            <span className="rounded-full bg-[#FAF8F5] border border-[#E7E0D6] px-3 py-1 font-mono text-[11px] font-bold text-[#8C6D1F]">
              Physical Mode &bull; IST
            </span>
          </div>

          <div className="grid gap-5 md:grid-cols-2 text-xs">
            <div className="rounded-2xl border border-[#E7E0D6] bg-[#FAF8F5] p-5 space-y-3">
              <div className="font-mono text-[11px] font-bold uppercase text-[#7B1123]">
                Day 01 &bull; Friday, 23 July 2027
              </div>
              <ul className="space-y-2 text-[#57534E]">
                <li><strong className="text-[#1C1917] font-mono">08:30 – 09:30</strong> &mdash; On-Site Registration, Kit &amp; I-Card Distribution</li>
                <li><strong className="text-[#1C1917] font-mono">09:30 – 11:00</strong> &mdash; Inaugural Ceremony &amp; Lamp Lighting</li>
                <li><strong className="text-[#1C1917] font-mono">11:15 – 13:00</strong> &mdash; Keynote Addresses (Track Plenary)</li>
                <li><strong className="text-[#1C1917] font-mono">14:00 – 17:00</strong> &mdash; Parallel Technical Track Sessions (I &amp; II)</li>
              </ul>
            </div>

            <div className="rounded-2xl border border-[#E7E0D6] bg-[#FAF8F5] p-5 space-y-3">
              <div className="font-mono text-[11px] font-bold uppercase text-[#7B1123]">
                Day 02 &bull; Saturday, 24 July 2027
              </div>
              <ul className="space-y-2 text-[#57534E]">
                <li><strong className="text-[#1C1917] font-mono">09:30 – 11:00</strong> &mdash; Invited Industry &amp; Academic Talks</li>
                <li><strong className="text-[#1C1917] font-mono">11:15 – 13:30</strong> &mdash; Parallel Technical &amp; Poster Sessions (III &amp; IV)</li>
                <li><strong className="text-[#1C1917] font-mono">14:30 – 15:45</strong> &mdash; Best Paper Evaluations &amp; Panel Discussion</li>
                <li><strong className="text-[#1C1917] font-mono">16:00 – 17:00</strong> &mdash; Valedictory Function &amp; Certificate Distribution</li>
              </ul>
            </div>
          </div>
        </div>

        {/* Action Link */}
        <div className="mt-10 rounded-3xl bg-white/80 backdrop-blur-md border border-white/20 p-6 flex flex-col sm:flex-row items-center justify-between gap-4 shadow-lg">
          <div className="text-xs text-[#57534E]">
            <span>Manuscript submission instructions and formatting guidelines are ready.</span>
          </div>
          <Link
            to="/submission"
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#7B1123] hover:bg-[#5C1324] px-5 py-2.5 text-xs font-bold text-white shadow-md transition-all shrink-0"
          >
            <span>Proceed to Paper Submission</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </Container>
    </div>
  );
}
