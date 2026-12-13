import CampusGallery from '../components/sections/CampusGallery';
import { Link } from 'react-router-dom';
import {
  ArrowUpRight,
  CalendarDays,
  MapPin,
  Download,
  Layers,
  BookOpen,
  Award,
  IndianRupee,
} from 'lucide-react';
import Container from '../components/common/Container';
import { useSiteConfig } from '../context/SiteConfigContext';
import { useCountdown } from '../hooks/useCountdown';
import './conference.css';

function ConferenceClock({ target }: { target: string }) {
  const { days, hours, minutes, seconds, isExpired } = useCountdown(target);
  if (isExpired) return null;
  return (
    <div className="summit-clock" role="timer" aria-label="Time until ETIMS 2027">
      <span>Conference begins in</span>
      <div>
        {[days, hours, minutes, seconds].map((value, i) => (
          <span key={i}>
            <b>{String(value).padStart(2, '0')}</b>
            {['Days', 'Hours', 'Min', 'Sec'][i]}
          </span>
        ))}
      </div>
    </div>
  );
}

export default function HeroSection() {
  const {
    conference,
    hostInstitution,
    tracks,
    categories,
    registrationStatus,
    submissionStatus,
    isEarlyFeeActive,
  } = useSiteConfig();
  const fee = Math.min(...categories.map((c) => (isEarlyFeeActive ? c.earlyFee : c.regularFee)));
  const features = [
    {
      icon: Layers,
      title: tracks.length + ' research tracks',
      sub: 'Explore the disciplines',
      path: '/tracks',
    },
    { icon: BookOpen, title: 'Double-blind review', sub: 'Submission guidelines', path: '/submission' },
    { icon: Award, title: 'Proceedings & certificates', sub: 'Conference outcomes', path: '/about' },
    {
      icon: IndianRupee,
      title: (isEarlyFeeActive ? 'Early fees' : 'Fees') + ' from ₹' + fee.toLocaleString('en-IN'),
      sub: 'View registration fees',
      path: '/registration',
    },
  ];
  return (
    <>
      <section className="summit" aria-labelledby="summit-name">
        <img
          className="summit-campus"
          fetchPriority="high"
          src="/assets/nsit-building-real.jpg"
          alt="Academic building at NSIT Bihta, Patna"
        />
        <svg className="summit-lines" viewBox="0 0 1440 240" preserveAspectRatio="none" aria-hidden="true">
          {Array.from({ length: 24 }, (_, i) => (
            <path
              key={i}
              d={
                'M-10 ' +
                (158 + i * 4) +
                ' C420 ' +
                (410 - i * 12) +
                ' 660 ' +
                (10 + i * 14) +
                ' 958 ' +
                (150 + i * 3) +
                ' S1300 ' +
                (110 - i * 4) +
                ' 1460 ' +
                (10 + i * 6)
              }
            />
          ))}
        </svg>
        <Container className="relative">
          <div className="summit-copy">
            <p className="summit-edition">{conference.edition}</p>
            <h1 id="summit-name">
              ETIMS <span>2027</span>
            </h1>
            <p className="summit-title">{conference.name}</p>
            <div className="summit-info">
              <Link to="/dates">
                <CalendarDays />
                {conference.dateDisplay}
                {conference.datesTentative && <small>(tentative)</small>}
              </Link>
              <Link to="/venue">
                <MapPin />
                {conference.venueShort}
              </Link>
            </div>
            <div className="summit-actions">
              <Link to="/submission">
                {submissionStatus.isOpen ? 'Submit paper' : 'Submission info'} <ArrowUpRight size={18} />
              </Link>
              <Link to="/registration">
                {registrationStatus.isOpen ? 'Register now' : 'Registration info'}
              </Link>
              <a href="/NSIT_Conference_Brochure_Final.pdf" target="_blank" rel="noopener noreferrer">
                <Download size={16} />
                Brochure (PDF)
              </a>
              <CampusGallery />
            </div>
          </div>
          <div className="summit-base">
            <Link to="/venue" className="summit-host">
              <span>Hosted by</span>
              {hostInstitution.name}
              <ArrowUpRight size={16} />
            </Link>
            <ConferenceClock target={conference.countdownTarget} />
          </div>
        </Container>
      </section>
      <nav aria-label="Conference highlights" className="bg-white">
        <Container className="summit-links">
          {features.map(({ icon: Icon, title, sub, path }) => (
            <Link key={path} to={path}>
              <Icon aria-hidden="true" strokeWidth={1.55} />
              <span>
                {title}
                <small>{sub} ↗</small>
              </span>
            </Link>
          ))}
        </Container>
      </nav>
    </>
  );
}
