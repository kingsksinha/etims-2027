import { useState, useEffect } from 'react';
import { CalendarPlus, ArrowUpRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useSiteConfig } from '../../context/SiteConfigContext';
import { downloadCalendarIcs } from '../../utils/calendar';
import Container from '../common/Container';

function istDay() {
  return new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
}
export default function Milestones() {
  const { timeline, hostInstitution } = useSiteConfig();
  const [today, setToday] = useState(istDay);
  useEffect(() => {
    const timer = window.setInterval(() => setToday(istDay()), 60000);
    return () => window.clearInterval(timer);
  }, []);
  const milestones = timeline
    .slice(1, 6)
    .filter((t) => t.dateRaw && /^\d{4}-\d{2}-\d{2}$/.test(t.dateRaw))
    .sort((a, b) => a.dateRaw!.localeCompare(b.dateRaw!));
  const next = milestones.find((item) => item.dateRaw! >= today);
  if (!milestones.length) return null;
  return (
    <section aria-labelledby="milestone-heading" className="bg-[#fffdf8] py-12 lg:py-16">
      <Container>
        <div className="flex flex-wrap items-center justify-between gap-x-4">
          <h2 id="milestone-heading" className="text-3xl font-bold tracking-tight text-[#411021] sm:text-4xl">
            Key dates
          </h2>
          <Link
            to="/dates"
            className="inline-flex min-h-11 items-center gap-1 text-sm font-bold text-[#7b1123] hover:underline"
          >
            Full timeline <ArrowUpRight size={16} />
          </Link>
        </div>
        <ol className="milestones">
          {milestones.map((item) => {
            const day = item.dateRaw!;
            const slug = item.milestone
              .toLowerCase()
              .replace(/[^a-z0-9]+/g, '-')
              .slice(0, 32);
            return (
              <li className={next === item ? 'next-date' : ''} key={item.phase}>
                <div>
                  <time dateTime={day}>
                    {new Date(day + 'T00:00:00Z').toLocaleDateString('en-GB', {
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric',
                      timeZone: 'UTC',
                    })}
                  </time>
                  <h3>{item.milestone}</h3>
                </div>
                {day >= today && (
                  <button
                    aria-label={'Add ' + item.milestone + ' to calendar'}
                    title="Download calendar event (.ics)"
                    onClick={() =>
                      downloadCalendarIcs({
                        uid: 'etims-2027-milestone-' + (timeline.indexOf(item) + 1) + '-' + slug,
                        dateIso: day,
                        summary: 'ETIMS 2027: ' + item.milestone,
                        description: item.note || item.milestone,
                        location: hostInstitution.name,
                        filename: 'ETIMS-2027-' + slug + '.ics',
                      })
                    }
                  >
                    <CalendarPlus size={16} />
                    <span>Add to calendar</span>
                  </button>
                )}
              </li>
            );
          })}
        </ol>
      </Container>
    </section>
  );
}
