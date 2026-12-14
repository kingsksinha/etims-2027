import { useState } from 'react';
import ConferencePlan from '../components/sections/ConferencePlan';
import CampusGallery from '../components/sections/CampusGallery';
import { Link } from 'react-router-dom';
import {
  ArrowUpRight,
  CalendarDays,
  MapPin,
  ChevronLeft,
  ChevronRight,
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
  const [hall, setHall] = useState(false);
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
          key={String(hall)}
          className="summit-campus"
          fetchPriority="high"
          src={hall ? '/assets/nsit-auditorium-real.jpg' : '/assets/nsit-building-real.jpg'}
          alt={hall ? 'Campus auditorium at NSIT Bihta' : 'Academic building at NSIT Bihta, Patna'}
        />
        <svg className="campus-orbit" viewBox="0 0 700 600" preserveAspectRatio="none" aria-hidden="true">
          {[0,1,2,3,4,5,6,7,8].map(i=>(
            <ellipse key={i} cx="560" cy="300" rx={476+6*i} ry={564-24*i}
              fill="none" stroke="#f6cd79" strokeWidth={i===0?2:0.8}
              opacity={i===0?1:0.36} vectorEffect="non-scaling-stroke"/>
          ))}
          {[100,230,400].map((y,i)=>(
            <circle key={y} cy={y} cx={560-482*Math.sqrt(1-((y-300)/540)**2)} r={i===1?5:3} fill="#ffde8c"/>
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
              <ConferencePlan />
              <div className="campus-control">
                <button aria-label="Previous campus view" onClick={() => setHall((v) => !v)}>
                  <ChevronLeft size={19} />
                </button>
                <CampusGallery hall={hall} />
                <button aria-label="Next campus view" onClick={() => setHall((v) => !v)}>
                  <ChevronRight size={19} />
                </button>
              </div>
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
