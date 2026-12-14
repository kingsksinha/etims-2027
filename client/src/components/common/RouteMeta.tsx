import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

const SITE_ORIGIN = 'https://etims--2027.vercel.app';

interface MetaEntry {
  title: string;
  description: string;
}

const DEFAULT_META: MetaEntry = {
  title: 'ETIMS 2027 | 1st National Conference on Emerging Technologies, Innovation and Multidisciplinary Studies',
  description:
    '1st National Conference on Emerging Technologies, Innovation and Multidisciplinary Studies (ETIMS 2027) at Netaji Subhas Institute of Technology (NSIT), Bihta, Patna, India on 23–24 July 2027.',
};

const ROUTE_META: Record<string, MetaEntry> = {
  '/dashboard': {title:'My ETIMS | ETIMS 2027',description:'Access your delegate pass, payment, paper status and certificate.'},
  '/certificate': {title:'Certificate verification | ETIMS 2027',description:'Check an ETIMS 2027 participation certificate.'},
  '/': DEFAULT_META,
  '/about': {
    title: 'About ETIMS 2027 & NSIT Bihta | National Conference',
    description:
      'Learn about ETIMS 2027, its multidisciplinary engineering & management scope, and host institution Netaji Subhas Institute of Technology (NSIT), Bihta, Patna.',
  },
  '/committees': {
    title: 'Organizing & Technical Committees | ETIMS 2027',
    description:
      'Meet the Patrons, General Chairs, Convenors, and Technical Program Committee guiding ETIMS 2027 at NSIT Bihta, Patna.',
  },
  '/tracks': {
    title: 'Conference Tracks (T1–T8) & Call for Papers | ETIMS 2027',
    description:
      'Explore all 8 multidisciplinary research tracks at ETIMS 2027 covering AI/ML, IoT & VLSI, Clean Energy, Civil Infrastructure, Management, and Applied Sciences.',
  },
  '/dates': {
    title: 'Important Dates & Submission Deadlines | ETIMS 2027',
    description:
      'Key deadlines for ETIMS 2027: Call for Papers (Jan 2027), Full Paper Submission (30 Mar 2027), Acceptance (31 May 2027), and Conference (23–24 Jul 2027).',
  },
  '/submission': {
    title: 'Paper Submission Guidelines & Manuscript Portal | ETIMS 2027',
    description:
      'Review IEEE-style formatting, plagiarism policy, and submit or track your manuscript for ETIMS 2027 at NSIT Bihta.',
  },
  '/registration': {
    title: 'Delegate Registration & Fee Schedule | ETIMS 2027',
    description:
      'View early-bird and regular delegate registration fees for faculty, industry professionals, research scholars, and students at ETIMS 2027.',
  },
  '/venue': {
    title: 'Venue, Travel & Accommodation — NSIT Bihta, Patna | ETIMS 2027',
    description:
      'Directions, campus facilities, Patna Airport & Bihta railway connectivity, and accommodation guidance for ETIMS 2027 at NSIT Bihta.',
  },
  '/contact': {
    title: 'Contact Secretariat & Conference Helpdesk | ETIMS 2027',
    description:
      'Reach the ETIMS 2027 Organizing Secretariat and Convenor at NSIT Bihta, Patna for paper submissions, registration, and sponsorship inquiries.',
  },
  '/verify': {
    title: 'Verify Delegate Credential | ETIMS 2027',
    description:
      'Verify official ETIMS 2027 delegate pass authenticity and registration confirmation status.',
  },
};

function upsertMeta(attr: 'name' | 'property', key: string, content: string): void {
  let el = document.head.querySelector(`meta[${attr}="${key}"]`) as HTMLMetaElement | null;
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.content = content;
}

export default function RouteMeta() {
  const { pathname } = useLocation();

  useEffect(() => {
    const normalized = pathname !== '/' && pathname.endsWith('/') ? pathname.slice(0, -1) : pathname;
    const meta = ROUTE_META[normalized] || DEFAULT_META;
    const canonicalUrl = `${SITE_ORIGIN}${normalized === '/' ? '/' : normalized}`;

    document.title = meta.title;
    upsertMeta('name', 'description', meta.description);
    upsertMeta('property', 'og:title', meta.title);
    upsertMeta('property', 'og:description', meta.description);
    upsertMeta('property', 'og:url', canonicalUrl);
    upsertMeta('name', 'twitter:title', meta.title);
    upsertMeta('name', 'twitter:description', meta.description);

    let canonical = document.head.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.rel = 'canonical';
      document.head.appendChild(canonical);
    }
    canonical.href = canonicalUrl;
  }, [pathname]);

  return null;
}
