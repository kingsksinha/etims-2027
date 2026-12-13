import { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  FileText,
  Upload,
  CheckCircle2,
  ShieldAlert,
  Sparkles,
  BookOpen,
  AlertTriangle,
  Search,
  Clock,
  Loader2,
  Calendar,
} from 'lucide-react';
import Container from '../components/common/Container';
import PaperSubmissionModal from '../components/modals/PaperSubmissionModal';
import TrackMatcherWidget from '../components/ui/TrackMatcherWidget';
import ParticipationJourneyStepper from '../components/ui/ParticipationJourneyStepper';
import { guardedFetch } from '../utils/apiGuard';
import { useSiteConfig } from '../context/SiteConfigContext';
import {
  SUBMISSION_GUIDELINES,
  REVIEW_AND_PUBLICATION,
  SUBMISSION_INSTRUCTIONS,
  CONVENOR,
} from '../utils/constants';

type ReviewStatus = 'Submitted' | 'Plagiarism Check' | 'Under Review' | 'Accepted';

interface SavedSubmission {
  trackingId: string;
  paperTitle: string;
  authorName: string;
  trackTitle: string;
  submittedAt: string;
  reviewStatus?: ReviewStatus;
}

export default function SubmissionPage() {
  const { submissionStatus } = useSiteConfig();
  const [searchParams] = useSearchParams();
  const initialTrack = searchParams.get('track') || undefined;
  const [activeTab, setActiveTab] = useState<'guidelines' | 'publication' | 'templates' | 'plagiarism' | 'faq' | 'status'>('guidelines');
  const [defaultTrackId, setDefaultTrackId] = useState<string | undefined>(initialTrack);
  const [modalOpen, setModalOpen] = useState(Boolean(initialTrack));
  const [recentSubmissions, setRecentSubmissions] = useState<SavedSubmission[]>([]);
  const [searchTrackingId, setSearchTrackingId] = useState('');
  const [trackedRecord, setTrackedRecord] = useState<SavedSubmission | null>(null);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);

  useEffect(() => {
    try {
      const loadList = (key: string): SavedSubmission[] => {
        const raw = localStorage.getItem(key);
        if (!raw) return [];
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed : [];
      };
      const merged = [...loadList('etims_submissions'), ...loadList('etims2027_submissions')];
      const unique = merged.filter(
        (item, idx, arr) =>
          item &&
          typeof item.trackingId === 'string' &&
          arr.findIndex((x) => x.trackingId === item.trackingId) === idx
      );
      setRecentSubmissions(unique);
      if (unique.length > 0) {
        setTrackedRecord((prev) => prev ?? unique[0]);
        setSearchTrackingId((prev) => prev || unique[0].trackingId);
      }
    } catch {
      // Ignore storage errors
    }
  }, [modalOpen]);

  const lookupSubmission = async (rawId: string) => {
    const query = rawId.trim().toUpperCase();
    if (!query) {
      setSearchError('Please enter a tracking ID (e.g. ETIMS27-TR01-4921)');
      return;
    }

    setSearching(true);
    setSearchError(null);

    const localMatch = recentSubmissions.find((s) => s.trackingId.toUpperCase() === query);
    try {
      const res = await guardedFetch(`/api/contact?resource=submissions&trackingId=${encodeURIComponent(query)}`);
      const data = await res.json().catch(() => null);
      if (data?.submission) {
        setTrackedRecord({
          trackingId: data.submission.trackingId,
          paperTitle: data.submission.paperTitle || localMatch?.paperTitle || 'Submitted Manuscript',
          authorName: data.submission.authorName || localMatch?.authorName || 'Corresponding Author',
          trackTitle: data.submission.trackTitle || localMatch?.trackTitle || 'ETIMS 2027 Track',
          submittedAt: data.submission.submittedAt || localMatch?.submittedAt || '',
          reviewStatus: (data.submission.reviewStatus as ReviewStatus) || 'Submitted',
        });
        setSearching(false);
        return;
      }

      // If cloud is connected and explicitly returned null, remove stale deleted record from localStorage
      if (data?.cloudSynced && data.submission === null) {
        setRecentSubmissions((prev) => prev.filter((s) => s.trackingId.toUpperCase() !== query));
        try {
          for (const key of ['etims_submissions', 'etims2027_submissions']) {
            const raw = JSON.parse(localStorage.getItem(key) || '[]');
            if (Array.isArray(raw)) {
              localStorage.setItem(
                key,
                JSON.stringify(raw.filter((s: SavedSubmission) => String(s?.trackingId || '').toUpperCase() !== query))
              );
            }
          }
        } catch {
          // ignore storage errors
        }
        setSearchError('No manuscript found matching this tracking ID (it may have been removed).');
        setTrackedRecord(null);
        setSearching(false);
        return;
      }
    } catch {
      // fall through to local cache only when offline
    }

    if (localMatch) {
      setTrackedRecord({ ...localMatch, reviewStatus: localMatch.reviewStatus || 'Submitted' });
    } else {
      setSearchError('No manuscript found matching this tracking ID. Please verify and retry.');
      setTrackedRecord(null);
    }
    setSearching(false);
  };

  const handleTrackSearch = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    lookupSubmission(searchTrackingId);
  };

  const handleSampleTrack = () => {
    const sampleId = 'ETIMS27-TR01-8421';
    setSearchTrackingId(sampleId);
    setSearchError(null);
    setTrackedRecord({
      trackingId: sampleId,
      paperTitle: 'Deep Neural Approaches in Multidisciplinary Engineering Systems',
      authorName: 'Dr. Priya Sharma & Co-Authors',
      trackTitle: 'Track 01: Computer Science and Artificial Intelligence',
      submittedAt: '19/11/2026, 8:45 PM IST',
      reviewStatus: 'Under Review',
    });
    setActiveTab('status');
  };

  return (
    <div className="relative min-h-screen bg-[#FAF8F5] text-[#1C1917] py-12 sm:py-16 overflow-hidden">
      {/* Ambience */}
      <div className="pointer-events-none absolute top-12 right-1/4 h-96 w-96 rounded-full bg-[#BF982E]/10 blur-[140px]" />

      <Container className="relative z-10">
        <div className="mb-10 sm:mb-12">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#7B1123]/30 bg-[#7B1123]/10 px-4 py-1.5 text-xs font-mono font-semibold text-[#7B1123] mb-4">
            <FileText className="h-3.5 w-3.5" />
            <span>Author Instructions & Manuscript Intake</span>
          </div>
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div>
              <h1 className="font-heading text-3xl sm:text-4xl md:text-5xl font-black tracking-tight text-[#1C1917]">
                Paper Submission <span className="text-[#7B1123]">Guidelines</span>
              </h1>
              <p className="mt-3 max-w-2xl text-sm sm:text-base text-[#57534E] leading-relaxed">
                Follow the standardized technical guidelines to prepare and submit your original research manuscript across 8 official multidisciplinary tracks for double-blind peer review at ETIMS 2027.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0 self-start lg:self-center">
              <button
                type="button"
                disabled={!submissionStatus.isOpen}
                onClick={() => setModalOpen(true)}
                className={`inline-flex items-center justify-center gap-2 rounded-2xl px-7 py-3.5 text-sm font-bold shadow-md transition-all ${
                  submissionStatus.isOpen
                    ? 'bg-[#7B1123] hover:bg-[#5C1324] text-white cursor-pointer'
                    : 'bg-[#E7E0D6] text-[#78716C] cursor-not-allowed shadow-none'
                }`}
              >
                <Upload className="h-4 w-4" />
                <span>
                  {submissionStatus.isOpen
                    ? 'Submit Manuscript'
                    : submissionStatus.state === 'paused'
                      ? 'Submissions Paused'
                      : submissionStatus.state === 'scheduled'
                        ? `Opens ${submissionStatus.openAt}`
                        : 'Submissions Closed'}
                </span>
              </button>
            </div>
          </div>

          {!submissionStatus.isOpen && (
            <div
              className={`mt-5 rounded-2xl border px-4 py-3 text-xs flex items-center gap-2.5 ${
                submissionStatus.state === 'paused'
                  ? 'border-amber-300 bg-amber-50/90 text-amber-950'
                  : submissionStatus.state === 'scheduled'
                    ? 'border-sky-300 bg-sky-50/90 text-sky-950'
                    : 'border-red-300 bg-red-50/90 text-red-950'
              }`}
            >
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>
                {submissionStatus.state === 'paused' ? (
                  <>
                    <strong>Submissions Temporarily Paused:</strong> Manuscript submissions are currently paused by the editorial committee. Please check back shortly or contact{' '}
                    <strong>{CONVENOR.email}</strong>.
                  </>
                ) : submissionStatus.state === 'scheduled' ? (
                  <>
                    <strong>Call for Papers Opens Soon:</strong> Manuscript submission opens on{' '}
                    <strong>{submissionStatus.openAt}</strong>.
                  </>
                ) : (
                  <>
                    <strong>Submissions Closed:</strong> The Call for Papers submission window for ETIMS 2027 is now closed. For queries, contact{' '}
                    <strong>{CONVENOR.email}</strong>.
                  </>
                )}
              </span>
            </div>
          )}

          <ParticipationJourneyStepper currentStep={2} />

          <div className="mt-8">
            <TrackMatcherWidget
              compact
              onSelectTrack={(trackId) => {
                setDefaultTrackId(trackId);
                setModalOpen(true);
              }}
            />
          </div>

          {/* Sub-Tabs */}
          <div className="mt-8 flex flex-wrap items-center gap-2 border-b border-[#E7E0D6] pb-4">
            <button
              type="button"
              onClick={() => setActiveTab('guidelines')}
              className={`rounded-xl px-4 py-2 text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                activeTab === 'guidelines'
                  ? 'bg-[#7B1123] text-white shadow-sm'
                  : 'bg-white border border-[#E7E0D6] text-[#57534E] hover:text-[#1C1917] hover:border-[#7B1123]/40'
              }`}
            >
              Author Guidelines
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('publication')}
              className={`rounded-xl px-4 py-2 text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                activeTab === 'publication'
                  ? 'bg-[#7B1123] text-white shadow-sm'
                  : 'bg-white border border-[#E7E0D6] text-[#57534E] hover:text-[#1C1917] hover:border-[#7B1123]/40'
              }`}
            >
              Review & Publication Policy
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('templates')}
              className={`rounded-xl px-4 py-2 text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                activeTab === 'templates'
                  ? 'bg-[#7B1123] text-white shadow-sm'
                  : 'bg-white border border-[#E7E0D6] text-[#57534E] hover:text-[#1C1917] hover:border-[#7B1123]/40'
              }`}
            >
              Formatting & Templates
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('plagiarism')}
              className={`rounded-xl px-4 py-2 text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                activeTab === 'plagiarism'
                  ? 'bg-[#7B1123] text-white shadow-sm'
                  : 'bg-white border border-[#E7E0D6] text-[#57534E] hover:text-[#1C1917] hover:border-[#7B1123]/40'
              }`}
            >
              Plagiarism & Similarity Policy
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('faq')}
              className={`rounded-xl px-4 py-2 text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                activeTab === 'faq'
                  ? 'bg-[#7B1123] text-white shadow-sm'
                  : 'bg-white border border-[#E7E0D6] text-[#57534E] hover:text-[#1C1917] hover:border-[#7B1123]/40'
              }`}
            >
              Author FAQs
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('status')}
              className={`rounded-xl px-4 py-2 text-xs sm:text-sm font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                activeTab === 'status'
                  ? 'bg-[#7B1123] text-white shadow-sm'
                  : 'bg-white border border-[#BF982E]/50 text-[#7B1123] hover:text-[#5C1324] hover:bg-[#FAF8F5]'
              }`}
            >
              <Search className="h-3.5 w-3.5" />
              <span>Track Manuscript Status</span>
              {recentSubmissions.length > 0 && (
                <span className="rounded-full bg-[#BF982E] text-[#450F1D] px-1.5 py-0.2 text-[10px] font-mono font-bold">
                  {recentSubmissions.length}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* TAB 1: GUIDELINES */}
        {activeTab === 'guidelines' && (
          <div className="space-y-8">
            <div className="grid gap-5 md:grid-cols-2">
              {SUBMISSION_GUIDELINES.map((guide, idx) => (
                <div
                  key={idx}
                  className="rounded-3xl border border-[#E7E0D6] bg-white p-6 sm:p-7 space-y-3.5 shadow-sm hover:border-[#7B1123]/40 hover:shadow-md transition-all duration-300 relative overflow-hidden group"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#7B1123]/10 text-[#7B1123] border border-[#7B1123]/25 font-mono text-xs font-bold">
                        0{idx + 1}
                      </div>
                      <h3 className="font-heading text-base sm:text-lg font-bold text-[#1C1917] group-hover:text-[#7B1123] transition-colors">
                        {guide.title}
                      </h3>
                    </div>
                    <CheckCircle2 className="h-4 w-4 text-[#BF982E] shrink-0 opacity-80" />
                  </div>
                  <p className="text-xs sm:text-sm text-[#57534E] leading-relaxed pl-1">
                    {guide.detail}
                  </p>
                  <div className="pt-2 border-t border-[#E7E0D6] flex items-center justify-between font-mono text-[10px] text-[#78716C]">
                    <span>STANDARD SPECIFICATION</span>
                    <span className="text-[#7B1123] font-semibold">ETIMS-2027-STD</span>
                  </div>
                </div>
              ))}
            </div>

            {/* Academic Submission Console HUD */}
            <div className="rounded-3xl border border-[#E7E0D6] bg-white p-7 sm:p-10 shadow-lg relative overflow-hidden">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-8 relative z-10">
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[10px] uppercase tracking-[0.25em] text-[#7B1123] font-bold block">
                      ONLINE PEER REVIEW INTAKE PORTAL
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 font-mono text-[9px] font-semibold text-emerald-700 border border-emerald-200">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-600 animate-pulse" />
                      ACTIVE
                    </span>
                  </div>
                  <h3 className="font-heading text-2xl sm:text-3xl font-black text-[#1C1917]">
                    Ready to Submit Your Research Manuscript?
                  </h3>
                  <p className="text-xs sm:text-sm text-[#57534E] max-w-2xl leading-relaxed">
                    Submissions are accepted in PDF format. Ensure all author names, affiliations, and acknowledgments are masked in the initial manuscript draft to comply with strict double-blind peer review protocols.
                  </p>
                </div>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 shrink-0">
                  <button
                    type="button"
                    onClick={() => setModalOpen(true)}
                    className="inline-flex items-center justify-center gap-2.5 rounded-xl bg-[#7B1123] hover:bg-[#5C1324] px-7 py-3.5 text-sm font-bold text-white shadow-md active:scale-95 transition-all cursor-pointer"
                  >
                    <Upload className="h-4.5 w-4.5 text-white" />
                    <span>Submit Manuscript Online</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Previously Submitted Papers Record Tracker */}
            {recentSubmissions.length > 0 && (
              <div className="rounded-3xl border border-[#BF982E]/40 bg-white p-6 space-y-4 shadow-sm">
                <div className="flex items-center justify-between border-b border-[#E7E0D6] pb-3">
                  <div className="flex items-center gap-2 text-[#BF982E]">
                    <Sparkles className="h-4 w-4" />
                    <h4 className="font-heading text-sm font-bold uppercase tracking-wider text-[#1C1917]">
                      My Submitted Manuscripts ({recentSubmissions.length})
                    </h4>
                  </div>
                  <span className="text-[10px] font-mono text-[#7B1123] bg-[#7B1123]/10 px-2 py-0.5 rounded font-semibold">
                    Active Submissions
                  </span>
                </div>

                <div className="space-y-3">
                  {recentSubmissions.map((sub, idx) => (
                    <div
                      key={idx}
                      className="rounded-2xl border border-[#E7E0D6] bg-[#FAF8F5] p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-bold text-[#7B1123] text-sm">
                            {sub.trackingId}
                          </span>
                          <span className="text-[10px] bg-[#BF982E]/15 text-[#BF982E] font-bold px-2 py-0.5 rounded font-mono">
                            Under Review
                          </span>
                        </div>
                        <p className="font-bold text-[#1C1917] mt-1">{sub.paperTitle}</p>
                        <p className="text-[#57534E] text-[11px] mt-0.5">
                          Track: {sub.trackTitle} &bull; Author: {sub.authorName} &bull; {sub.submittedAt}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => setModalOpen(true)}
                        className="text-xs font-mono text-[#7B1123] font-semibold hover:underline shrink-0"
                      >
                        Submit Additional Draft &rarr;
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 2: PUBLICATION & REVIEW POLICY */}
        {activeTab === 'publication' && (
          <div className="space-y-6">
            <div className="rounded-3xl border border-[#E7E0D6] bg-white p-6 sm:p-8 space-y-6 shadow-md">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#7B1123]/10 text-[#7B1123] border border-[#7B1123]/25">
                  <BookOpen className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="font-heading text-xl font-bold text-[#1C1917]">
                    Review & Publication Framework
                  </h3>
                  <p className="text-xs text-[#57534E]">
                    Official policy from the ETIMS 2027 Conference Secretariat
                  </p>
                </div>
              </div>

              <div className="rounded-2xl border border-[#E7E0D6] bg-[#FAF8F5] p-5 space-y-3">
                <span className="text-xs font-mono text-[#7B1123] uppercase font-bold tracking-wider block">
                  Peer Review & Proceedings Outlet
                </span>
                <p className="text-sm text-[#1C1917] leading-relaxed">
                  {REVIEW_AND_PUBLICATION.policy}
                </p>
              </div>

              {/* Publisher & Indexing Disclaimer */}
              <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 flex items-start gap-3.5">
                <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <h4 className="font-heading text-sm font-bold text-amber-900">
                    Official Publisher & Indexing Notice
                  </h4>
                  <p className="text-xs text-amber-800 leading-relaxed font-mono">
                    {REVIEW_AND_PUBLICATION.disclaimer}
                  </p>
                </div>
              </div>

              {/* Author Requirement Checklist */}
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-2xl border border-[#E7E0D6] bg-[#FAF8F5] p-4 space-y-2">
                  <span className="text-[10px] font-mono text-[#7B1123] font-semibold uppercase block">Mandatory Presentation</span>
                  <p className="text-xs text-[#57534E] leading-relaxed">
                    {SUBMISSION_INSTRUCTIONS.authorRequirement}
                  </p>
                </div>

                <div className="rounded-2xl border border-[#E7E0D6] bg-[#FAF8F5] p-4 space-y-2">
                  <span className="text-[10px] font-mono text-[#7B1123] font-semibold uppercase block">Abstract Length</span>
                  <p className="text-xs text-[#57534E] leading-relaxed">
                    Abstract submissions must contain {SUBMISSION_INSTRUCTIONS.abstractRequirement}, accompanied by full papers in standard format.
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: TEMPLATES */}
        {activeTab === 'templates' && (
          <div className="space-y-6">
            <div className="rounded-3xl border border-[#E7E0D6] bg-white p-6 sm:p-8 space-y-6 shadow-md">
              <h3 className="font-heading text-xl font-bold text-[#1C1917]">
                Standard Manuscript Specifications
              </h3>

              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-2xl border border-[#E7E0D6] bg-[#FAF8F5] p-4">
                  <span className="text-[10px] font-mono text-[#7B1123] font-semibold uppercase block">Abstract Scope</span>
                  <p className="font-heading text-base font-bold text-[#1C1917] mt-1">150–250 Words</p>
                  <p className="text-[11px] text-[#57534E] mt-0.5">Problem, methodology, outcomes</p>
                </div>

                <div className="rounded-2xl border border-[#E7E0D6] bg-[#FAF8F5] p-4">
                  <span className="text-[10px] font-mono text-[#7B1123] font-semibold uppercase block">Page Limit</span>
                  <p className="font-heading text-base font-bold text-[#1C1917] mt-1">6 to 8 Pages</p>
                  <p className="text-[11px] text-[#57534E] mt-0.5">Including references & figures</p>
                </div>

                <div className="rounded-2xl border border-[#E7E0D6] bg-[#FAF8F5] p-4">
                  <span className="text-[10px] font-mono text-[#7B1123] font-semibold uppercase block">Page Layout</span>
                  <p className="font-heading text-base font-bold text-[#1C1917] mt-1">Two-Column Format</p>
                  <p className="text-[11px] text-[#57534E] mt-0.5">Standard A4 page size</p>
                </div>

                <div className="rounded-2xl border border-[#E7E0D6] bg-[#FAF8F5] p-4">
                  <span className="text-[10px] font-mono text-[#7B1123] font-semibold uppercase block">File Format</span>
                  <p className="font-heading text-base font-bold text-[#1C1917] mt-1">PDF (.pdf)</p>
                  <p className="text-[11px] text-[#57534E] mt-0.5">Font-embedded without passwords</p>
                </div>
              </div>

              <div className="pt-4 border-t border-[#E7E0D6] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <p className="text-xs text-[#57534E]">
                  Download the starter ETIMS 2027 two-column templates below (remember to omit author names in the initial double-blind review draft).
                </p>
                <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                  <a
                    href="/templates/ETIMS_2027_Word_Template.doc"
                    download="ETIMS_2027_Word_Template.doc"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#7B1123] hover:bg-[#5C1324] px-4 py-2 text-xs font-bold text-white shadow-xs transition-colors"
                  >
                    <FileText className="h-3.5 w-3.5 text-[#F3D993]" />
                    <span>Word Template (.doc)</span>
                  </a>
                  <a
                    href="/templates/ETIMS_2027_LaTeX_Template.tex"
                    download="ETIMS_2027_LaTeX_Template.tex"
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#7B1123]/30 bg-[#FAF8F5] hover:bg-[#7B1123]/10 px-4 py-2 text-xs font-bold text-[#7B1123] transition-colors"
                  >
                    <BookOpen className="h-3.5 w-3.5" />
                    <span>LaTeX Template (.tex)</span>
                  </a>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: PLAGIARISM */}
        {activeTab === 'plagiarism' && (
          <div className="space-y-6">
            <div className="rounded-3xl border border-[#E7E0D6] bg-white p-6 sm:p-8 space-y-4 shadow-md">
              <div className="flex items-center gap-3 text-[#7B1123]">
                <ShieldAlert className="h-6 w-6 text-[#BF982E]" />
                <h3 className="font-heading text-xl font-bold text-[#1C1917]">
                  Zero Tolerance on Academic Plagiarism
                </h3>
              </div>

              <p className="text-sm text-[#57534E] leading-relaxed">
                All submitted manuscripts are subjected to automated similarity analysis using industry-standard screening engines. Papers exhibiting plagiarism, self-plagiarism, or excessive conceptual overlap without proper attribution will be summarily rejected without technical review.
              </p>

              <div className="grid gap-4 sm:grid-cols-3 pt-2">
                <div className="rounded-2xl border border-[#E7E0D6] bg-[#FAF8F5] p-4">
                  <span className="text-2xl font-black text-[#7B1123] font-mono block">&lt; 15%</span>
                  <p className="text-xs font-semibold text-[#1C1917] mt-1">Overall Similarity Index</p>
                  <p className="text-[11px] text-[#57534E] mt-0.5">Maximum permissible total similarity</p>
                </div>

                <div className="rounded-2xl border border-[#E7E0D6] bg-[#FAF8F5] p-4">
                  <span className="text-2xl font-black text-[#BF982E] font-mono block">&lt; 3%</span>
                  <p className="text-xs font-semibold text-[#1C1917] mt-1">Single Source Overlap</p>
                  <p className="text-[11px] text-[#57534E] mt-0.5">Max allowable from any single publication</p>
                </div>

                <div className="rounded-2xl border border-[#E7E0D6] bg-[#FAF8F5] p-4">
                  <span className="text-2xl font-black text-[#7B1123] font-mono block">100%</span>
                  <p className="text-xs font-semibold text-[#1C1917] mt-1">Double-Blind Review</p>
                  <p className="text-[11px] text-[#57534E] mt-0.5">Author names masked during evaluation</p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 5: FAQS */}
        {activeTab === 'faq' && (
          <div className="space-y-4">
            <div className="rounded-3xl border border-[#E7E0D6] bg-white p-6 space-y-2 shadow-sm">
              <h4 className="font-heading text-sm font-bold text-[#1C1917]">
                Can I submit a paper with co-authors from multiple institutions?
              </h4>
              <p className="text-xs text-[#57534E] leading-relaxed">
                Yes. Multidisciplinary and inter-institutional collaborative research is strongly encouraged for ETIMS 2027.
              </p>
            </div>

            <div className="rounded-3xl border border-[#E7E0D6] bg-white p-6 space-y-2 shadow-sm">
              <h4 className="font-heading text-sm font-bold text-[#1C1917]">
                Is in-person attendance mandatory for accepted authors?
              </h4>
              <p className="text-xs text-[#57534E] leading-relaxed">
                At least one author must register and present the paper in person during the conference technical sessions at NSIT Bihta, Patna on 23–24 July 2027.
              </p>
            </div>

            <div className="rounded-3xl border border-[#E7E0D6] bg-white p-6 space-y-2 shadow-sm">
              <h4 className="font-heading text-sm font-bold text-[#1C1917]">
                Will papers be published in conference proceedings?
              </h4>
              <p className="text-xs text-[#57534E] leading-relaxed">
                All registered and presented papers meeting academic standards will be included in the official conference proceedings with ISBN / DOI attribution.
              </p>
            </div>
          </div>
        )}

        {/* TAB 6: TRACK MANUSCRIPT STATUS */}
        {activeTab === 'status' && (
          <div className="space-y-8">
            {/* Search Console Card */}
            <div className="rounded-3xl border border-[#BF982E]/40 bg-white p-6 sm:p-8 shadow-md">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6 border-b border-[#E7E0D6] pb-4">
                <div>
                  <span className="font-mono text-xs text-[#7B1123] font-bold uppercase tracking-wider block">
                    DOUBLE-BLIND REVIEW TRACKER
                  </span>
                  <h3 className="font-heading text-xl sm:text-2xl font-black text-[#1C1917] mt-1">
                    Track Manuscript Review Status
                  </h3>
                  <p className="text-xs text-[#57534E] mt-0.5">
                    Enter your assigned tracking reference ID to inspect real-time double-blind review milestones.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleSampleTrack}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#BF982E]/50 bg-[#FAF8F5] px-3.5 py-1.5 text-xs font-mono font-bold text-[#7B1123] hover:bg-white transition-colors cursor-pointer self-start md:self-auto shrink-0"
                >
                  <Sparkles className="h-3.5 w-3.5 text-[#BF982E]" />
                  <span>Try Demo ID: ETIMS27-TR01-8421</span>
                </button>
              </div>

              {/* Search Input Bar */}
              <form onSubmit={handleTrackSearch} className="flex flex-col sm:flex-row gap-3">
                <div className="relative flex-1">
                  <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#7B1123]" />
                  <input
                    type="text"
                    value={searchTrackingId}
                    onChange={(e) => setSearchTrackingId(e.target.value)}
                    placeholder="Enter Tracking ID (e.g. ETIMS27-TR01-8421)"
                    className="w-full rounded-xl border border-[#E7E0D6] bg-[#FAF8F5] pl-10 pr-4 py-3 text-xs sm:text-sm font-mono text-[#1C1917] placeholder:text-[#A8A29E] focus:border-[#7B1123] focus:bg-white focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={searching}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#7B1123] hover:bg-[#5C1324] px-6 py-3 text-xs sm:text-sm font-bold text-white shadow-md transition-all cursor-pointer disabled:opacity-70 shrink-0"
                >
                  {searching ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Querying TPC Pipeline...</span>
                    </>
                  ) : (
                    <>
                      <Search className="h-4 w-4" />
                      <span>Check Status</span>
                    </>
                  )}
                </button>
              </form>

              {searchError && (
                <div className="mt-4 flex items-center gap-2 rounded-xl bg-red-50 border border-red-200 p-3 text-xs text-red-700">
                  <AlertTriangle className="h-4 w-4 shrink-0 text-red-600" />
                  <span>{searchError}</span>
                </div>
              )}

              {/* Quick Select from Recent Submissions */}
              {recentSubmissions.length > 0 && (
                <div className="mt-5 pt-4 border-t border-[#E7E0D6]">
                  <span className="text-[11px] font-mono text-[#78716C] uppercase block mb-2 font-bold">
                    Or select from submissions on this device:
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {recentSubmissions.map((sub, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => {
                          setSearchTrackingId(sub.trackingId);
                          lookupSubmission(sub.trackingId);
                        }}
                        className={`rounded-lg px-3 py-1.5 text-xs font-mono transition-all cursor-pointer border ${
                          trackedRecord?.trackingId === sub.trackingId
                            ? 'bg-[#7B1123] text-white border-[#7B1123]'
                            : 'bg-[#FAF8F5] text-[#57534E] border-[#E7E0D6] hover:border-[#7B1123]'
                        }`}
                      >
                        {sub.trackingId}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Live Progress Timeline (When Record Selected) */}
            {trackedRecord && (() => {
              const status: ReviewStatus = trackedRecord.reviewStatus || 'Submitted';
              const stageNum =
                status === 'Accepted'
                  ? 4
                  : status === 'Under Review'
                  ? 3
                  : status === 'Plagiarism Check'
                  ? 2
                  : 1;
              return (
              <div className="rounded-3xl border border-[#E7E0D6] bg-white p-6 sm:p-9 shadow-md space-y-6">
                {/* Header Status Strip */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E7E0D6] pb-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-base sm:text-lg font-black text-[#7B1123]">
                        {trackedRecord.trackingId}
                      </span>
                      <span className={`rounded-full border px-2.5 py-0.5 text-[10px] font-mono font-bold ${
                        status === 'Accepted'
                          ? 'bg-emerald-100 border-emerald-300 text-emerald-800'
                          : status === 'Under Review'
                          ? 'bg-amber-100 border-amber-300 text-amber-800'
                          : status === 'Plagiarism Check'
                          ? 'bg-sky-100 border-sky-300 text-sky-800'
                          : 'bg-[#7B1123]/10 border-[#7B1123]/30 text-[#7B1123]'
                      }`}>
                        {status.toUpperCase()}
                      </span>
                    </div>
                    <h4 className="font-heading text-lg sm:text-xl font-bold text-[#1C1917] mt-1">
                      {trackedRecord.paperTitle}
                    </h4>
                    <p className="text-xs text-[#57534E] mt-0.5">
                      {trackedRecord.trackTitle} &bull; Submitted by: <strong>{trackedRecord.authorName}</strong>
                    </p>
                  </div>

                  <span className="rounded-xl border border-[#BF982E]/40 bg-[#FAF8F5] px-3.5 py-2 text-right font-mono text-xs text-[#7B1123] font-bold shrink-0">
                    STATUS: STAGE {stageNum} OF 4
                  </span>
                </div>

                {/* 4-Stage Visual Milestones Timeline */}
                <div className="space-y-4">
                  <span className="font-mono text-xs uppercase text-[#78716C] font-bold block">
                    PEER-REVIEW WORKFLOW STAGES:
                  </span>

                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    {/* Stage 1 */}
                    <div className={`rounded-2xl p-4 space-y-2 ${
                      stageNum === 1
                        ? 'border-2 border-[#BF982E] bg-[#FAF8F5] shadow-xs ring-1 ring-[#BF982E]/30'
                        : 'border border-emerald-300 bg-emerald-50/50'
                    }`}>
                      <div className="flex items-center justify-between">
                        <span className={`text-[10px] font-mono font-bold uppercase ${
                          stageNum === 1 ? 'text-[#7B1123]' : 'text-emerald-700'
                        }`}>
                          STAGE 01 // INTAKE
                        </span>
                        {stageNum === 1 ? (
                          <Clock className="h-4 w-4 text-[#BF982E]" />
                        ) : (
                          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                        )}
                      </div>
                      <h5 className="font-heading text-sm font-bold text-[#1C1917]">
                        Format & Scope Verification
                      </h5>
                      <p className="text-[11px] text-[#57534E]">
                        {stageNum === 1
                          ? 'Manuscript received by Secretariat Desk and queued for double-blind format screening.'
                          : 'Masked for double-blind compliance. Page limit and formatting verified.'}
                      </p>
                      <span className={`inline-block rounded px-2 py-0.5 text-[10px] font-mono font-bold ${
                        stageNum === 1
                          ? 'bg-[#BF982E]/20 text-[#7B1123]'
                          : 'bg-emerald-100 text-emerald-800'
                      }`}>
                        {stageNum === 1 ? 'RECEIVED' : 'PASSED'}
                      </span>
                    </div>

                    {/* Stage 2 */}
                    <div className={`rounded-2xl p-4 space-y-2 ${
                      stageNum >= 3
                        ? 'border border-emerald-300 bg-emerald-50/50'
                        : stageNum === 2
                        ? 'border-2 border-[#BF982E] bg-[#FAF8F5] shadow-xs ring-1 ring-[#BF982E]/30'
                        : 'border border-[#E7E0D6] bg-white opacity-80'
                    }`}>
                      <div className="flex items-center justify-between">
                        <span className={`text-[10px] font-mono font-bold uppercase ${
                          stageNum >= 3
                            ? 'text-emerald-700'
                            : stageNum === 2
                            ? 'text-[#7B1123]'
                            : 'text-[#78716C]'
                        }`}>
                          STAGE 02 // SCREENING
                        </span>
                        {stageNum >= 3 ? (
                          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                        ) : stageNum === 2 ? (
                          <Clock className="h-4 w-4 text-[#BF982E] animate-spin-slow" />
                        ) : (
                          <Clock className="h-4 w-4 text-[#78716C]" />
                        )}
                      </div>
                      <h5 className="font-heading text-sm font-bold text-[#1C1917]">
                        Plagiarism &amp; Similarity
                      </h5>
                      <p className="text-[11px] text-[#57534E]">
                        {stageNum >= 3
                          ? 'Similarity screening cleared within the 15% tolerance threshold.'
                          : stageNum === 2
                          ? 'Undergoing institutional plagiarism & similarity index screening.'
                          : 'Awaiting TPC plagiarism and similarity index verification.'}
                      </p>
                      <span className={`inline-block rounded px-2 py-0.5 text-[10px] font-mono font-bold ${
                        stageNum >= 3
                          ? 'bg-emerald-100 text-emerald-800'
                          : stageNum === 2
                          ? 'bg-[#BF982E]/20 text-[#7B1123]'
                          : 'bg-zinc-100 text-zinc-600'
                      }`}>
                        {stageNum >= 3 ? 'CLEARED (<15%)' : stageNum === 2 ? 'IN SCREENING' : 'QUEUED'}
                      </span>
                    </div>

                    {/* Stage 3 */}
                    <div className={`rounded-2xl p-4 space-y-2 ${
                      stageNum === 4
                        ? 'border border-emerald-300 bg-emerald-50/50'
                        : stageNum === 3
                        ? 'border-2 border-[#BF982E] bg-[#FAF8F5] shadow-xs ring-1 ring-[#BF982E]/30'
                        : 'border border-[#E7E0D6] bg-white opacity-80'
                    }`}>
                      <div className="flex items-center justify-between">
                        <span className={`text-[10px] font-mono font-bold uppercase ${
                          stageNum === 4
                            ? 'text-emerald-700'
                            : stageNum === 3
                            ? 'text-[#7B1123]'
                            : 'text-[#78716C]'
                        }`}>
                          STAGE 03 // PEER REVIEW
                        </span>
                        {stageNum === 4 ? (
                          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                        ) : stageNum === 3 ? (
                          <Clock className="h-4 w-4 text-[#BF982E] animate-spin-slow" />
                        ) : (
                          <Clock className="h-4 w-4 text-[#78716C]" />
                        )}
                      </div>
                      <h5 className="font-heading text-sm font-bold text-[#1C1917]">
                        Double-Blind TPC Evaluation
                      </h5>
                      <p className="text-[11px] text-[#57534E]">
                        {stageNum >= 3
                          ? 'Assigned to independent domain referees evaluating novelty, rigor, and clarity.'
                          : 'Will be assigned to domain referees once Stage 02 screening completes.'}
                      </p>
                      <span className={`inline-block rounded px-2 py-0.5 text-[10px] font-mono font-bold ${
                        stageNum === 4
                          ? 'bg-emerald-100 text-emerald-800'
                          : stageNum === 3
                          ? 'bg-[#BF982E]/20 text-[#7B1123]'
                          : 'bg-zinc-100 text-zinc-600'
                      }`}>
                        {stageNum === 4 ? 'COMPLETED' : stageNum === 3 ? 'IN PROGRESS' : 'PENDING'}
                      </span>
                    </div>

                    {/* Stage 4 */}
                    <div className={`rounded-2xl p-4 space-y-2 ${
                      stageNum === 4
                        ? 'border-2 border-emerald-500 bg-emerald-50/70 shadow-xs'
                        : 'border border-[#E7E0D6] bg-white opacity-80'
                    }`}>
                      <div className="flex items-center justify-between">
                        <span className={`text-[10px] font-mono font-bold uppercase ${
                          stageNum === 4 ? 'text-emerald-700' : 'text-[#78716C]'
                        }`}>
                          STAGE 04 // DECISION
                        </span>
                        {stageNum === 4 ? (
                          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                        ) : (
                          <Calendar className="h-4 w-4 text-[#78716C]" />
                        )}
                      </div>
                      <h5 className="font-heading text-sm font-bold text-[#1C1917]">
                        Acceptance Notification
                      </h5>
                      <p className="text-[11px] text-[#57534E]">
                        {stageNum === 4
                          ? 'Manuscript accepted by the Technical Program Committee! Proceed to Delegate Registration.'
                          : 'Review scores aggregated by Track Chair. Official decision letter dispatched on completion.'}
                      </p>
                      <span className={`inline-block rounded px-2 py-0.5 text-[10px] font-mono font-bold ${
                        stageNum === 4
                          ? 'bg-emerald-600 text-white'
                          : 'bg-zinc-100 text-zinc-600'
                      }`}>
                        {stageNum === 4 ? 'ACCEPTED' : 'TARGET: 31 MAY 2027'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Secretariat Follow-Up Box */}
                <div className="rounded-2xl border border-[#E7E0D6] bg-[#FAF8F5] p-4 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
                  <div className="text-[#57534E]">
                    <span>Need to submit revisions or contact the Track Chair? Quote your tracking reference: </span>
                    <strong className="text-[#7B1123] font-mono">{trackedRecord.trackingId}</strong>
                  </div>
                  <a
                    href={`mailto:${CONVENOR.email}?subject=${encodeURIComponent(`Inquiry regarding Manuscript ${trackedRecord.trackingId}`)}`}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#7B1123] hover:bg-[#5C1324] px-4 py-2 font-mono font-bold text-white shrink-0 transition-colors"
                  >
                    <span>Contact Secretariat</span>
                  </a>
                </div>
              </div>
              );
            })()}
          </div>
        )}

        {/* Paper Submission Modal */}
        <PaperSubmissionModal
          isOpen={modalOpen && submissionStatus.isOpen}
          onClose={() => setModalOpen(false)}
          defaultTrackId={defaultTrackId}
        />
      </Container>
    </div>
  );
}
