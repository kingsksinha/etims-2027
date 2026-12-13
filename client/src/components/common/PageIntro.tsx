import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ChevronRight,
  BookOpen,
  Users,
  Layers,
  CalendarDays,
  FileText,
  Ticket,
  MapPin,
  Mail,
  ShieldCheck,
} from 'lucide-react';
import { useSiteConfig } from '../../context/SiteConfigContext';
import type { ReactNode } from 'react';
import Container from './Container';

const sections = {
  about: [
    BookOpen,
    'About NSIT',
    'The institute and the conference',
    'Meet the host of ETIMS 2027 and explore its departments, campus and research community.',
  ],
  committees: [
    Users,
    'Committees',
    'Organising committee & advisory board',
    'Find the people behind ETIMS 2027 by name, role, department or institution.',
  ],
  tracks: [
    Layers,
    'Tracks',
    'Research tracks',
    'Explore eight disciplines or match your paper to a track using your title or keywords.',
  ],
  dates: [
    CalendarDays,
    'Dates',
    'Conference calendar',
    'Plan your submission, save deadlines and explore the two-day programme.',
  ],
  submission: [
    FileText,
    'Submission',
    'Submit your paper',
    'Choose a track and prepare your manuscript for double-blind review. You’ll need a registered delegate pass ID.',
  ],
  registration: [
    Ticket,
    'Registration',
    'Delegate registration',
    'Compare fees, register for the conference or retrieve your pass and payment documents.',
  ],
  venue: [
    MapPin,
    'Venue',
    'Plan your visit',
    'Find the NSIT campus in Bihta, compare travel routes and check accommodation options.',
  ],
  contact: [
    Mail,
    'Contact',
    'Contact the secretariat',
    'Ask the organising team about registration, manuscripts or travel to NSIT Bihta.',
  ],
  verify: [
    ShieldCheck,
    'Verification',
    'Verify a delegate pass',
    'Use the QR code on a pass or enter its ID to check registration and payment status.',
  ],
} as const;
export default function PageIntro({
  section,
  children,
}: {
  section: keyof typeof sections;
  children?: ReactNode;
}) {
  const [Icon, label, title, description] = sections[section];
  const { conference, registrationStatus, submissionStatus, isEarlyFeeActive } = useSiteConfig();
  const variation = Object.keys(sections).indexOf(section);
  return (
    <header className="chapter">
      <Container>
        <div className="chapter-art" aria-hidden="true">
          <svg viewBox="0 0 420 360" fill="none" stroke="currentColor">
            <circle cx="210" cy="180" r="167" strokeDasharray="1 6" />
            <circle cx="210" cy="180" r="143" opacity=".35" />
            {Array.from({ length: 32 }, (_, i) => (
              <ellipse
                key={i}
                cx="210"
                cy="180"
                rx={154 + 12 * Math.cos((i * Math.PI * (variation + 2)) / 16)}
                ry={75 + 10 * Math.sin((i * Math.PI * (variation + 2)) / 16)}
                transform={'rotate(' + i * 5.625 + ' 210 180)'}
                strokeWidth=".8"
                opacity=".58"
              />
            ))}
            <circle cx="210" cy="180" r="58" strokeWidth="1" opacity=".55" />
            <circle cx="67" cy="180" r="4" fill="currentColor" />
            <circle cx="353" cy="180" r="4" fill="currentColor" />
          </svg>
          <Icon strokeWidth={1.25} />
        </div>
        <div className="chapter-body">
          <nav aria-label="Breadcrumb">
            <Link to="/">ETIMS 2027</Link>
            <ChevronRight size={14} />
            {label}
          </nav>
          <h1>{title}</h1>
          <p>{description}</p>
          {section === 'dates' && <p className="chapter-note">{conference.datesTentativeNote}</p>}
          {section === 'registration' && (
            <p className="chapter-note">
              {registrationStatus.isOpen
                ? isEarlyFeeActive
                  ? 'Early registration rates'
                  : 'Regular registration rates'
                : registrationStatus.label}
            </p>
          )}
          {section === 'submission' && <p className="chapter-note">Submissions · {submissionStatus.label}</p>}
          {children && <div className="chapter-actions">{children}</div>}
        </div>
      </Container>
    </header>
  );
}

export function Jump({ id, children }: { id: string; children: ReactNode }) {
  return (
    <a href={'#' + id}>
      {children}
      <ArrowRight size={15} />
    </a>
  );
}
