import { createContext, useContext, useState, useEffect, useMemo, type ReactNode } from 'react';
import {
  CONFERENCE,
  CONFERENCE_TIMELINE,
  REGISTRATION_CATEGORIES,
  REGISTRATION_TERMS,
  type RegistrationCategoryItem,
  type TimelineItem,
} from '../utils/constants';
import { guardedFetch } from '../utils/apiGuard';

export interface LiveSiteConfig {
  announcementEnabled: boolean;
  announcementText: string;
  submissionsDemoMode: boolean;
  registrationDemoMode: boolean;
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
  terms: {
    earlyDeadline: string;
    finalDeadline: string;
    inclusions: string;
    publicationNote: string;
    currency: string;
  };
}

const DEFAULT_VALUE: LiveSiteConfig = {
  announcementEnabled: false,
  announcementText: '',
  submissionsDemoMode: true,
  registrationDemoMode: true,
  conference: CONFERENCE,
  timeline: CONFERENCE_TIMELINE,
  categories: REGISTRATION_CATEGORIES,
  terms: { ...REGISTRATION_TERMS },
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

  useEffect(() => {
    let active = true;
    guardedFetch('/api/site-config')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data?.config && typeof data.config === 'object') {
          setRawOverride(data.config);
        }
      })
      .catch(() => {
        // Silent fallback to static brochure defaults
      });
    return () => {
      active = false;
    };
  }, []);

  const value = useMemo<LiveSiteConfig>(() => {
    if (!rawOverride) return DEFAULT_VALUE;

    const mergedTimeline: TimelineItem[] = Array.isArray(rawOverride.timeline)
      ? CONFERENCE_TIMELINE.map((base, idx) => {
          const ov = rawOverride.timeline[idx];
          if (!ov || typeof ov !== 'object') return base;
          return {
            ...base,
            milestone: typeof ov.milestone === 'string' && ov.milestone.trim() ? ov.milestone : base.milestone,
            statusText: typeof ov.statusText === 'string' && ov.statusText.trim() ? ov.statusText : base.statusText,
            dateRaw: typeof ov.dateRaw === 'string' && ov.dateRaw.trim() ? ov.dateRaw : base.dateRaw,
            note: typeof ov.note === 'string' && ov.note.trim() ? ov.note : base.note,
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

    return {
      announcementEnabled: Boolean(rawOverride.announcementEnabled),
      announcementText:
        typeof rawOverride.announcementText === 'string' ? rawOverride.announcementText.trim() : '',
      submissionsDemoMode:
        typeof rawOverride.submissionsDemoMode === 'boolean' ? rawOverride.submissionsDemoMode : true,
      registrationDemoMode:
        typeof rawOverride.registrationDemoMode === 'boolean' ? rawOverride.registrationDemoMode : true,
      conference: {
        ...CONFERENCE,
        dateDisplay:
          typeof rawOverride.dateDisplay === 'string' && rawOverride.dateDisplay.trim()
            ? rawOverride.dateDisplay
            : CONFERENCE.dateDisplay,
        modeVenueText:
          typeof rawOverride.modeVenueText === 'string' && rawOverride.modeVenueText.trim()
            ? rawOverride.modeVenueText
            : CONFERENCE.modeVenueText,
        callForPapersHeadline:
          typeof rawOverride.callForPapersHeadline === 'string' && rawOverride.callForPapersHeadline.trim()
            ? rawOverride.callForPapersHeadline
            : CONFERENCE.callForPapersHeadline,
        contactEmail:
          typeof rawOverride.contactEmail === 'string' && rawOverride.contactEmail.trim()
            ? rawOverride.contactEmail
            : CONFERENCE.contactEmail,
        contactPhone:
          typeof rawOverride.contactPhone === 'string' && rawOverride.contactPhone.trim()
            ? rawOverride.contactPhone
            : CONFERENCE.contactPhone,
      },
      timeline: mergedTimeline,
      categories: mergedCategories,
      terms: {
        ...REGISTRATION_TERMS,
        earlyDeadline:
          typeof rawOverride.earlyDeadline === 'string' && rawOverride.earlyDeadline.trim()
            ? rawOverride.earlyDeadline
            : REGISTRATION_TERMS.earlyDeadline,
        finalDeadline:
          typeof rawOverride.finalDeadline === 'string' && rawOverride.finalDeadline.trim()
            ? rawOverride.finalDeadline
            : REGISTRATION_TERMS.finalDeadline,
        inclusions:
          typeof rawOverride.inclusions === 'string' && rawOverride.inclusions.trim()
            ? rawOverride.inclusions
            : REGISTRATION_TERMS.inclusions,
      },
    };
  }, [rawOverride]);

  return <SiteConfigContext.Provider value={value}>{children}</SiteConfigContext.Provider>;
}

export function useSiteConfig(): LiveSiteConfig {
  return useContext(SiteConfigContext);
}
