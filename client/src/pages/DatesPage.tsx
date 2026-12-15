import PageIntro, { Jump } from '../components/common/PageIntro';
import './dates.css';
import { useState, useEffect } from 'react';
import {
  Calendar,
  ArrowRight,
  Download,
  Megaphone,
  FileText,
  Users,
  CheckCircle2,
  Camera,
  CreditCard,
  CalendarPlus,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import Container from '../components/common/Container';
import CountdownTimer from '../components/ui/CountdownTimer';

import { useSiteConfig } from '../context/SiteConfigContext';
import { downloadAgenda, downloadCalendarIcs } from '../utils/calendar';

function istDay() {
  return new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
}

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
  const [today, setToday] = useState(istDay);
  useEffect(() => {
    const timer = setInterval(() => setToday(istDay()), 60000);
    return () => clearInterval(timer);
  }, []);
  const { conference: CONFERENCE, timeline: CONFERENCE_TIMELINE, sessionList } = useSiteConfig();
  const sessions = (sessionList || '')
    .split('\n')
    .map((row) => row.split('|').map((v) => v.trim()))
    .filter((row) => row[0] && row[1]);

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

  const entries = CONFERENCE_TIMELINE.map((item, idx) => {
    const day = item.dateRaw || '';
    const valid = /^\d{4}-\d{2}-\d{2}$/.test(day) && Number.isFinite(Date.parse(day));
    const monthOnly = /^[a-z]+\s+\d{4}$/i.test(item.statusText.trim());
    const conference = item.phase === 'Conference Days';
    const end = conference && valid ? new Date(Date.parse(day) + 86400000).toISOString().slice(0, 10) : day;
    const past = valid && (monthOnly ? day.slice(0, 7) < today.slice(0, 7) : end < today);
    const slug = item.milestone
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .slice(0, 32);
    const event = valid
      ? {
          uid: 'etims-2027-milestone-' + (idx + 1) + '-' + slug,
          dateIso: day,
          summary: 'ETIMS 2027: ' + item.milestone + (monthOnly ? ' (month reminder)' : ''),
          description: item.note || item.milestone,
          location: CONFERENCE.venueShort,
          filename: 'ETIMS-2027-' + slug + '.ics',
        }
      : null;
    return { item, idx, day, past, monthOnly, conference, event };
  });
  const deadlines = entries
    .filter((e) => e.event && !e.past && !e.monthOnly && !e.conference)
    .sort((a, b) => a.day.localeCompare(b.day));
  const next = deadlines[0];
  const [filter, setFilter] = useState('All');
  const visible = entries.filter(
    (e) =>
      filter === 'All' ||
      (filter === 'Registration' ? e.item.phase.toLowerCase().includes('registration') : !e.past),
  );

  return (
    <div className="relative min-h-screen bg-[#FAF8F5] pb-14 text-[#1C1917]">
      <PageIntro section="dates">
        <Jump id="deadlines">Deadlines</Jump>
        <Jump id="programme">Two-day programme</Jump>
      </PageIntro>
      <Container className="relative min-w-0">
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
                Technical oral paper sessions, plenary keynotes, and academic exhibitions hosted on campus at
                Netaji Subhas Institute of Technology, Bihta, Patna, Bihar.
              </p>

              <div className="pt-1.5">
                <button
                  type="button"
                  onClick={downloadCalendarEvent}
                  className="inline-flex items-center gap-2 rounded-xl border border-[#7B1123] bg-white px-4 py-2.5 text-xs font-bold text-[#7B1123] hover:bg-[#7B1123] hover:text-white transition-all duration-300 cursor-pointer shadow-xs"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Add to calendar (.ics)</span>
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

        <section id="deadlines" className="date-book" tabIndex={-1} aria-labelledby="timeline-title">
          <div className="date-tools">
            <h2 id="timeline-title">Conference timeline</h2>
            {next && (
              <button
                onClick={() =>
                  downloadAgenda(
                    deadlines.flatMap((e) => (e.event ? [e.event] : [])),
                    'ETIMS-2027-key-dates.ics',
                  )
                }
              >
                <Download size={16} /> Save {deadlines.length} upcoming dates
              </button>
            )}
          </div>
          <div className="date-tools">
            <div className="date-filters">
              {['All', 'Upcoming', 'Registration'].map((label) => (
                <button key={label} aria-pressed={filter === label} onClick={() => setFilter(label)}>
                  {label}
                </button>
              ))}
            </div>
            <small aria-live="polite">{visible.length} milestones · India time (IST)</small>
          </div>
          <ol>
            {visible.map((entry) => {
              const { item, idx, day, past, monthOnly, conference, event } = entry;
              const Icon = getPhaseIcon(item.phase);
              const highlight = next === entry;
              return (
                <li key={idx} className={highlight ? 'date-next' : past ? 'date-past' : ''}>
                  <div className="date-stamp">
                    <time dateTime={monthOnly ? day.slice(0, 7) : day}>{item.statusText}</time>
                    {highlight && <strong>{day === today ? 'Due today' : 'Next key date'}</strong>}
                    {past && <small>Passed</small>}
                    {conference && CONFERENCE.datesTentative && <small>Tentative</small>}
                  </div>
                  <div className="date-info">
                    <span>
                      <Icon size={15} />
                      {item.phase}
                    </span>
                    <h3>{item.milestone}</h3>
                    <p>{item.note}</p>
                  </div>
                  {event && (
                    <button
                      aria-label={'Add ' + item.milestone + ' to calendar'}
                      title="Download calendar file (.ics)"
                      onClick={() => (conference ? downloadCalendarEvent() : downloadCalendarIcs(event))}
                    >
                      <CalendarPlus size={17} />
                      {monthOnly ? 'Month reminder' : 'Add to calendar'}
                    </button>
                  )}
                </li>
              );
            })}
          </ol>
          {!visible.length && <p>No upcoming milestones. Select All to see the full timeline.</p>}
        </section>

        {/* Tentative 2-Day Program Schedule */}
        <div
          id="programme"
          tabIndex={-1}
          className="mt-10 rounded-3xl border border-[#E7E0D6] bg-white p-6 sm:p-8 shadow-sm space-y-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E7E0D6] pb-3">
            <div>
              <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#7B1123]">
                Conference Program Outline
              </span>
              <h3 className="font-heading text-xl font-bold text-[#1C1917] mt-0.5">
                {sessions.length ? 'Conference schedule' : 'Tentative two-day outline'} ·{' '}
                {CONFERENCE.dateDisplay}
                {sessions.length > 0 && CONFERENCE.datesTentative ? ' (tentative)' : ''}
              </h3>
            </div>
            <span className="rounded-full bg-[#FAF8F5] border border-[#E7E0D6] px-3 py-1 font-mono text-[11px] font-bold text-[#8C6D1F]">
              Physical Mode &bull; IST
            </span>
          </div>

          {sessions.length ? (
            sessions.map(([time, title, room], i) => (
              <div key={i} className="programme-row">
                <b>{time}</b>
                <div>
                  {title}
                  <p>{room}</p>
                </div>
              </div>
            ))
          ) : (
            <div className="grid gap-5 md:grid-cols-2 text-xs">
              <div className="rounded-2xl border border-[#E7E0D6] bg-[#FAF8F5] p-5 space-y-3">
                <div className="font-mono text-[11px] font-bold uppercase text-[#7B1123]">
                  Day 01 &bull; Friday, 23 July 2027
                </div>
                <ul className="space-y-2 text-[#57534E]">
                  <li>
                    <strong className="text-[#1C1917] font-mono">08:30 – 09:30</strong> &mdash; On-Site
                    Registration, Kit &amp; I-Card Distribution
                  </li>
                  <li>
                    <strong className="text-[#1C1917] font-mono">09:30 – 11:00</strong> &mdash; Inaugural
                    Ceremony &amp; Lamp Lighting
                  </li>
                  <li>
                    <strong className="text-[#1C1917] font-mono">11:15 – 13:00</strong> &mdash; Keynote
                    Addresses (Track Plenary)
                  </li>
                  <li>
                    <strong className="text-[#1C1917] font-mono">14:00 – 17:00</strong> &mdash; Parallel
                    Technical Track Sessions (I &amp; II)
                  </li>
                </ul>
              </div>

              <div className="rounded-2xl border border-[#E7E0D6] bg-[#FAF8F5] p-5 space-y-3">
                <div className="font-mono text-[11px] font-bold uppercase text-[#7B1123]">
                  Day 02 &bull; Saturday, 24 July 2027
                </div>
                <ul className="space-y-2 text-[#57534E]">
                  <li>
                    <strong className="text-[#1C1917] font-mono">09:30 – 11:00</strong> &mdash; Invited
                    Industry &amp; Academic Talks
                  </li>
                  <li>
                    <strong className="text-[#1C1917] font-mono">11:15 – 13:30</strong> &mdash; Parallel
                    Technical &amp; Poster Sessions (III &amp; IV)
                  </li>
                  <li>
                    <strong className="text-[#1C1917] font-mono">14:30 – 15:45</strong> &mdash; Best Paper
                    Evaluations &amp; Panel Discussion
                  </li>
                  <li>
                    <strong className="text-[#1C1917] font-mono">16:00 – 17:00</strong> &mdash; Valedictory
                    Function &amp; Certificate Distribution
                  </li>
                </ul>
              </div>
            </div>
          )}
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
