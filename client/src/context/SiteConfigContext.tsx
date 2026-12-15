import { createContext, useContext, useState, useEffect, useMemo, useCallback, useRef, type ReactNode } from 'react';
import {
  CONFERENCE,
  CONFERENCE_TIMELINE,
  CONVENOR,
  HOST_INSTITUTION,
  ORGANISING_STRUCTURE,
  REGISTRATION_CATEGORIES,
  REGISTRATION_TERMS,
  RESEARCH_TRACKS,
  type RegistrationCategoryItem,
  type ResearchTrackItem,
  type TimelineItem,
} from '../utils/constants';
import { guardedFetch } from '../utils/apiGuard';

export type PortalMode = 'open' | 'paused' | 'closed' | 'auto';
export type PortalResolvedState = 'open' | 'paused' | 'closed' | 'scheduled';

export interface PortalStatus {
  mode: PortalMode;
  state: PortalResolvedState;
  isOpen: boolean;
  openAt?: string;
  closeAt?: string;
  label: string;
}

export function resolvePortalState(
  mode: PortalMode | undefined,
  openAt?: string,
  closeAt?: string,
  todayIst = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' })
): PortalStatus {
  const safeMode: PortalMode =
    mode === 'paused' || mode === 'closed' || mode === 'auto' ? mode : 'open';

  if (safeMode === 'paused') {
    return { mode: safeMode, state: 'paused', isOpen: false, openAt, closeAt, label: 'Paused' };
  }
  if (safeMode === 'closed') {
    return { mode: safeMode, state: 'closed', isOpen: false, openAt, closeAt, label: 'Closed' };
  }
  if (safeMode === 'auto') {
    if (openAt && todayIst < openAt) {
      return {
        mode: safeMode,
        state: 'scheduled',
        isOpen: false,
        openAt,
        closeAt,
        label: `Opens ${openAt}`,
      };
    }
    if (closeAt && todayIst > closeAt) {
      return {
        mode: safeMode,
        state: 'closed',
        isOpen: false,
        openAt,
        closeAt,
        label: `Closed (${closeAt})`,
      };
    }
    return {
      mode: safeMode,
      state: 'open',
      isOpen: true,
      openAt,
      closeAt,
      label: closeAt ? `Open until ${closeAt}` : 'Open',
    };
  }
  return { mode: safeMode, state: 'open', isOpen: true, openAt, closeAt, label: 'Open' };
}

const MONTH_INDEX: Record<string, string> = {
  jan: '01',
  january: '01',
  feb: '02',
  february: '02',
  mar: '03',
  march: '03',
  apr: '04',
  april: '04',
  may: '05',
  jun: '06',
  june: '06',
  jul: '07',
  july: '07',
  aug: '08',
  august: '08',
  sep: '09',
  sept: '09',
  september: '09',
  oct: '10',
  october: '10',
  nov: '11',
  november: '11',
  dec: '12',
  december: '12',
};

export function parseDeadlineToIsoDate(raw: string): string | null {
  const s = String(raw || '').trim();
  if (!s) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const match = s.match(/^(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})$/);
  if (match) {
    const day = match[1].padStart(2, '0');
    const month = MONTH_INDEX[match[2].toLowerCase()];
    const year = match[3];
    if (month) return `${year}-${month}-${day}`;
  }
  const parsed = Date.parse(s);
  if (!Number.isNaN(parsed)) {
    return new Date(parsed).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
  }
  return null;
}

export function isEarlyBirdActive(earlyDeadline: string): boolean {
  const iso = parseDeadlineToIsoDate(earlyDeadline);
  if (!iso) return true;
  const todayIst = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
  return todayIst <= iso;
}

// Older CMS defaults predate the 150–250 word limit enforced on submission.
function abstractGuidance(text:string) {
  return text.replace(/(abstract\s*)~?250\s*[-–]\s*300 words/gi,
    (_match:string,prefix:string)=>prefix+'150–250 words');
}

export interface LiveSiteConfig {
  refresh: () => Promise<boolean>;
  galleryList?: string;
  speakerList?: string;
  sessionList?: string;
  publicationPolicy?: string;
  refundPolicy?: string;
  announcementEnabled: boolean;
  announcementText: string;
  submissionsDemoMode: boolean;
  registrationDemoMode: boolean;
  registrationStatus: PortalStatus;
  submissionStatus: PortalStatus;
  conference: Omit<
    typeof CONFERENCE,
    'dateDisplay' | 'modeVenueText' | 'callForPapersHeadline' | 'contactEmail' | 'contactPhone'
  > & {
    dateDisplay: string;
    modeVenueText: string;
    callForPapersHeadline: string;
    contactEmail: string;
    contactPhone: string;
  };
  timeline: TimelineItem[];
  categories: RegistrationCategoryItem[];
  tracks: ResearchTrackItem[];
  terms: {
    earlyDeadline: string;
    finalDeadline: string;
    inclusions: string;
    publicationNote: string;
    currency: string;
  };
  isEarlyFeeActive: boolean;
  paymentInfo: {
    upiId: string;
    bankAccountName: string;
    bankBranch: string;
    bankIfsc: string;
  };
  convenor: {
    name: string;
    title: string;
    email: string;
    phone: string;
  };
  leadership: {
    chiefPatronName: string;
    chiefPatronDesignation: string;
    patronName: string;
    patronDesignation: string;
    coPatronName: string;
    coPatronDesignation: string;
  };
  hostInstitution: {
    name: string;
    location: string;
    fullAddress: string;
    description: string;
  };
  submissionPolicy: {
    submissionNote: string;
    plagiarismLimit: string;
  };
}

const DEFAULT_VALUE: LiveSiteConfig = {
  refresh:async()=>false,
  announcementEnabled: false,
  announcementText: '',
  submissionsDemoMode: false,
  registrationDemoMode: false,
  registrationStatus: resolvePortalState('open', '2026-12-01', '2027-07-10'),
  submissionStatus: resolvePortalState('open', '2026-12-01', '2027-03-30'),
  conference: CONFERENCE,
  timeline: CONFERENCE_TIMELINE,
  categories: REGISTRATION_CATEGORIES,
  tracks: RESEARCH_TRACKS,
  terms: { ...REGISTRATION_TERMS },
  isEarlyFeeActive: isEarlyBirdActive(REGISTRATION_TERMS.earlyDeadline),
  paymentInfo: {
    upiId: 'etims2027@nsitbihta.sbi',
    bankAccountName: 'NSIT ETIMS 2027 Conference',
    bankBranch: 'SBI, Bihta Campus, Patna',
    bankIfsc: 'SBIN0006378',
  },
  convenor: {
    name: CONVENOR.name,
    title: CONVENOR.title,
    email: CONVENOR.email,
    phone: CONVENOR.phone,
  },
  leadership: {
    chiefPatronName: ORGANISING_STRUCTURE.chiefPatron.name,
    chiefPatronDesignation: ORGANISING_STRUCTURE.chiefPatron.designation,
    patronName: ORGANISING_STRUCTURE.patron.name,
    patronDesignation: ORGANISING_STRUCTURE.patron.designation,
    coPatronName: ORGANISING_STRUCTURE.coPatron.name,
    coPatronDesignation: ORGANISING_STRUCTURE.coPatron.designation,
  },
  hostInstitution: {
    name: HOST_INSTITUTION.name,
    location: HOST_INSTITUTION.location,
    fullAddress: HOST_INSTITUTION.fullAddress,
    description: HOST_INSTITUTION.description,
  },
  submissionPolicy: {
    submissionNote:
      'Manuscripts must be original, unpublished work formatted in IEEE two-column style (max 6 pages, PDF/DOCX up to 3 MB, abstract 150–250 words).',
    plagiarismLimit: '15% similarity index (Turnitin / iThenticate)',
  },
};

const SiteConfigContext = createContext<LiveSiteConfig>(DEFAULT_VALUE);

function formatInr(amount: number): string {
  return `₹ ${amount.toLocaleString('en-IN')}`;
}

function formatInrCompact(amount: number): string {
  return `₹${amount.toLocaleString('en-IN')}`;
}

export function SiteConfigProvider({ children }: { children: ReactNode }) {
  const [rawOverride, setRawOverride] = useState<Record<string, any> | null>(null);

  const [notice,setNotice]=useState('');
  const [day,setDay]=useState(()=>new Date().toLocaleDateString('en-CA',{timeZone:'Asia/Kolkata'}));
  const inflight=useRef<Promise<boolean>|null>(null);
  const refresh=useCallback(()=>{
    if(inflight.current)return inflight.current;
    const request=async()=>{
      try{
        const response=await guardedFetch('/api/site-config',{cache:'no-store',skipDedup:true});
        if(!response.ok)return false;
        const data=await response.json();
        if(!data.success||!(data.config===null||typeof data.config==='object'))return false;
        const config=data.config||{};
        setRawOverride(prev=>JSON.stringify(prev)===JSON.stringify(config)?prev:config);
        return true;
      }catch{return false}
      finally{inflight.current=null}
    };
    inflight.current=request();
    return inflight.current;
  },[]);
  useEffect(()=>{
    const sync=()=>{
      if(document.visibilityState==='hidden')return;
      setDay(new Date().toLocaleDateString('en-CA',{timeZone:'Asia/Kolkata'}));
      void refresh();
    };
    sync();
    const timer=window.setInterval(sync,60000);
    window.addEventListener('focus',sync);
    document.addEventListener('visibilitychange',sync);
    return ()=>{
      clearInterval(timer);
      window.removeEventListener('focus',sync);
      document.removeEventListener('visibilitychange',sync);
    };
  },[refresh]);

  const value = useMemo<LiveSiteConfig>(() => {
    if (!rawOverride) return {...DEFAULT_VALUE,refresh};

    const mergedTimeline: TimelineItem[] = Array.isArray(rawOverride.timeline)
      ? CONFERENCE_TIMELINE.map((base, idx) => {
          const ov = rawOverride.timeline[idx];
          if (!ov || typeof ov !== 'object') return base;
          return {
            ...base,
            milestone: typeof ov.milestone === 'string' && ov.milestone.trim() ? ov.milestone : base.milestone,
            statusText: typeof ov.statusText === 'string' && ov.statusText.trim() ? ov.statusText : base.statusText,
            dateRaw: typeof ov.dateRaw === 'string' && ov.dateRaw.trim() ? ov.dateRaw : base.dateRaw,
            note: typeof ov.note === 'string' && ov.note.trim()
              ? abstractGuidance(ov.note) : base.note,
          };
        })
      : CONFERENCE_TIMELINE;

    const mergedCategories: RegistrationCategoryItem[] = Array.isArray(rawOverride.categories)
      ? REGISTRATION_CATEGORIES.map((base, idx) => {
          const ov = rawOverride.categories[idx];
          if (!ov || typeof ov !== 'object') return base;
          const earlyFee = typeof ov.earlyFee === 'number' && ov.earlyFee >= 0 ? ov.earlyFee : base.earlyFee;
          const regularFee = typeof ov.regularFee === 'number' && ov.regularFee >= 0 ? ov.regularFee : base.regularFee;
          return {
            ...base,
            earlyFee,
            regularFee,
            earlyFormatted: formatInr(earlyFee),
            regularFormatted: formatInr(regularFee),
            scope: typeof ov.scope === 'string' && ov.scope.trim() ? ov.scope : base.scope,
            feeStatus: `Early: ${formatInrCompact(earlyFee)} / Regular: ${formatInrCompact(regularFee)} (INR)`,
          };
        })
      : REGISTRATION_CATEGORIES;

    const mergedTracks: ResearchTrackItem[] = Array.isArray(rawOverride.tracks)
      ? RESEARCH_TRACKS.map((base, idx) => {
          const ov = rawOverride.tracks[idx];
          if (!ov || typeof ov !== 'object') return base;
          const topics =
            typeof ov.topicsText === 'string' && ov.topicsText.trim()
              ? ov.topicsText.split(',').map((t: string) => t.trim()).filter(Boolean)
              : base.illustrativeTopics;
          return {
            ...base,
            title: typeof ov.title === 'string' && ov.title.trim() ? ov.title : base.title,
            tagline: typeof ov.tagline === 'string' && ov.tagline.trim() ? ov.tagline : base.tagline,
            illustrativeTopics: topics,
          };
        })
      : RESEARCH_TRACKS;

    const pickStr = (key: string, fallback: string) =>
      typeof rawOverride[key] === 'string' && rawOverride[key].trim()
        ? rawOverride[key].trim()
        : fallback;

    const regMode = rawOverride.registrationMode as PortalMode | undefined;
    const regOpenAt =
      typeof rawOverride.registrationOpenAt === 'string' ? rawOverride.registrationOpenAt : '2026-12-01';
    const regCloseAt =
      typeof rawOverride.registrationCloseAt === 'string' ? rawOverride.registrationCloseAt : '2027-07-10';
    const subMode = rawOverride.submissionMode as PortalMode | undefined;
    const subOpenAt =
      typeof rawOverride.submissionOpenAt === 'string' ? rawOverride.submissionOpenAt : '2026-12-01';
    const subCloseAt =
      typeof rawOverride.submissionCloseAt === 'string' ? rawOverride.submissionCloseAt : '2027-03-30';

    return {
      refresh,
      galleryList: typeof rawOverride.galleryList === 'string' ? rawOverride.galleryList.trim() : '',
      speakerList: typeof rawOverride.speakerList === 'string' ? rawOverride.speakerList.trim() : '',
      sessionList: typeof rawOverride.sessionList === 'string' ? rawOverride.sessionList.trim() : '',
      publicationPolicy: typeof rawOverride.publicationPolicy === 'string' ? rawOverride.publicationPolicy.trim() : '',
      refundPolicy: typeof rawOverride.refundPolicy === 'string' ? rawOverride.refundPolicy.trim() : '',
      announcementEnabled: Boolean(rawOverride.announcementEnabled),
      announcementText:
        typeof rawOverride.announcementText === 'string' ? rawOverride.announcementText.trim() : '',
      submissionsDemoMode: Boolean(rawOverride.submissionsDemoMode),
      registrationDemoMode: Boolean(rawOverride.registrationDemoMode),
      registrationStatus: resolvePortalState(regMode, regOpenAt, regCloseAt, day),
      submissionStatus: resolvePortalState(subMode, subOpenAt, subCloseAt, day),
      conference: {
        ...CONFERENCE,
        dateDisplay: pickStr('dateDisplay', CONFERENCE.dateDisplay),
        modeVenueText: pickStr('modeVenueText', CONFERENCE.modeVenueText),
        callForPapersHeadline: pickStr('callForPapersHeadline', CONFERENCE.callForPapersHeadline),
        contactEmail: pickStr('contactEmail', CONFERENCE.contactEmail),
        contactPhone: pickStr('contactPhone', CONFERENCE.contactPhone),
      },
      timeline: mergedTimeline,
      categories: mergedCategories,
      tracks: mergedTracks,
      terms: {
        ...REGISTRATION_TERMS,
        earlyDeadline: pickStr('earlyDeadline', REGISTRATION_TERMS.earlyDeadline),
        finalDeadline: pickStr('finalDeadline', REGISTRATION_TERMS.finalDeadline),
        inclusions: pickStr('inclusions', REGISTRATION_TERMS.inclusions),
      },
      isEarlyFeeActive:
        rawOverride.feeTierMode === 'early'
          ? true
          : rawOverride.feeTierMode === 'regular'
          ? false
          : isEarlyBirdActive(pickStr('earlyDeadline', REGISTRATION_TERMS.earlyDeadline)),
      paymentInfo: {
        upiId: pickStr('upiId', DEFAULT_VALUE.paymentInfo.upiId),
        bankAccountName: pickStr('bankAccountName', DEFAULT_VALUE.paymentInfo.bankAccountName),
        bankBranch: pickStr('bankBranch', DEFAULT_VALUE.paymentInfo.bankBranch),
        bankIfsc: pickStr('bankIfsc', DEFAULT_VALUE.paymentInfo.bankIfsc),
      },
      convenor: {
        name: pickStr('convenorName', CONVENOR.name),
        title: pickStr('convenorTitle', CONVENOR.title),
        email: pickStr('contactEmail', CONVENOR.email),
        phone: pickStr('contactPhone', CONVENOR.phone),
      },
      leadership: {
        chiefPatronName: pickStr('chiefPatronName', ORGANISING_STRUCTURE.chiefPatron.name),
        chiefPatronDesignation: pickStr('chiefPatronDesignation', ORGANISING_STRUCTURE.chiefPatron.designation),
        patronName: pickStr('patronName', ORGANISING_STRUCTURE.patron.name),
        patronDesignation: pickStr('patronDesignation', ORGANISING_STRUCTURE.patron.designation),
        coPatronName: pickStr('coPatronName', ORGANISING_STRUCTURE.coPatron.name),
        coPatronDesignation: pickStr('coPatronDesignation', ORGANISING_STRUCTURE.coPatron.designation),
      },
      hostInstitution: {
        name: pickStr('hostName', HOST_INSTITUTION.name),
        location: pickStr('hostLocation', HOST_INSTITUTION.location),
        fullAddress: pickStr('hostFullAddress', HOST_INSTITUTION.fullAddress),
        description: pickStr('hostDescription', HOST_INSTITUTION.description),
      },
      submissionPolicy: {
        submissionNote: abstractGuidance(pickStr('submissionNote', DEFAULT_VALUE.submissionPolicy.submissionNote)),
        plagiarismLimit: pickStr('plagiarismLimit', DEFAULT_VALUE.submissionPolicy.plagiarismLimit),
      },
    };
  }, [rawOverride,refresh,day]);


  const previous=useRef('');
  useEffect(()=>{
    if(!rawOverride)return;
    const signature=JSON.stringify([value.registrationStatus,value.submissionStatus,value.isEarlyFeeActive,
      value.categories.map(c=>[c.earlyFee,c.regularFee]),value.terms.earlyDeadline,value.paymentInfo]);
    if(previous.current && previous.current!==signature){
      setNotice('Conference settings changed. Registration is '+value.registrationStatus.label.toLowerCase()+
      ' and submissions are '+value.submissionStatus.label.toLowerCase()+'. Review current fees before paying.');
    }
    previous.current=signature;
  },[rawOverride,value]);

  return <SiteConfigContext.Provider value={value}>{children}
    {notice&&<div role="status" className="fixed bottom-4 left-4 right-4 z-[9999] mx-auto max-w-xl rounded-xl bg-[#5C1324] p-4 text-sm text-white shadow-lg">
      {notice} <button className="underline font-semibold" onClick={()=>setNotice('')}>Dismiss</button>
    </div>}
    </SiteConfigContext.Provider>;
}

export function useSiteConfig(): LiveSiteConfig {
  return useContext(SiteConfigContext);
}
