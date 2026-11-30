import { useState, useMemo, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  ShieldCheck,
  FileSpreadsheet,
  FileText,
  Users,
  IndianRupee,
  Clock,
  CheckCircle2,
  Sparkles,
  Trash2,
  ArrowLeft,
  Lock,
  LogOut,
  Eye,
  EyeOff,
  AlertCircle,
  Monitor,
  Mail,
  BellRing,
  X,
} from 'lucide-react';
import Container from '../components/common/Container';
import { RESEARCH_TRACKS, REGISTRATION_CATEGORIES, CONVENOR } from '../utils/constants';
import { printSubmissionPass, printDelegatePass } from '../utils/printPass';

interface StoredSubmission {
  trackingId: string;
  authorName: string;
  email: string;
  phone?: string;
  institution?: string;
  trackId?: string;
  trackTitle: string;
  paperTitle: string;
  abstract?: string;
  fileName?: string;
  fileSize?: string;
  submittedAt: string;
  reviewStatus?: 'Submitted' | 'Under Review' | 'Accepted';
}

interface StoredDelegate {
  delegateId: string;
  fullName: string;
  email: string;
  phone?: string;
  institution: string;
  category: string;
  badge: string;
  feeAmount: string;
  presentationType: string;
  paymentMode: string;
  utrNumber?: string;
  registeredAt: string;
  utrVerified?: boolean;
  utrVerifiedAt?: string;
}

function buildDelegateEmailHref(del: StoredDelegate, isVerified: boolean): string {
  const statusLine = isVerified
    ? 'UTR VERIFIED & PASS CONFIRMED'
    : 'Provisional Pass (Awaiting UTR Verification)';
  const subject = isVerified
    ? `ETIMS 2027 Confirmed Delegate Pass - ${del.delegateId} (UTR Verified)`
    : `ETIMS 2027 Delegate Registration Update - ${del.delegateId}`;
  const body = [
    `Dear ${del.fullName},`,
    '',
    isVerified
      ? 'Greetings from the ETIMS 2027 Organizing Secretariat at NSIT Bihta, Patna! Your registration payment / UTR has been VERIFIED by the Finance Desk, and your Official Delegate Pass is now confirmed.'
      : 'Greetings from the ETIMS 2027 Organizing Secretariat at NSIT Bihta, Patna! Here are your current delegate registration details:',
    '',
    '========================================================================',
    '          ETIMS 2027 - OFFICIAL CONFERENCE DELEGATE PASS',
    '    Netaji Subhas Institute of Technology (NSIT), Bihta, Patna',
    '========================================================================',
    `DELEGATE PASS ID      : ${del.delegateId}`,
    `DELEGATE NAME         : ${del.fullName}`,
    `INSTITUTION           : ${del.institution}`,
    `CATEGORY              : ${del.category} (${del.badge})`,
    `TARIFF AMOUNT         : ${del.feeAmount} (INR)`,
    `PARTICIPATION ROLE    : ${del.presentationType}`,
    `PAYMENT MODE          : ${del.paymentMode}`,
    ...(del.utrNumber ? [`UTR / REF NUMBER      : ${del.utrNumber}`] : []),
    `VERIFICATION STATUS   : ${statusLine}`,
    `CONFERENCE DATES      : 23–24 July 2027 (Physical Mode)`,
    `VENUE                 : NSIT Campus, Amhara, Bihta, Patna, Bihar`,
    '========================================================================',
    '',
    'Please present this pass (digital or printed) at the NSIT Registration Desk on 23–24 July 2027 to collect your delegate kit and badge.',
    '',
    'Warm regards,',
    `${CONVENOR.name} (Conference Convenor)`,
    `Email: ${CONVENOR.email} | Phone: ${CONVENOR.phone}`,
  ].join('\n');

  return `mailto:${encodeURIComponent(del.email)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

const DEMO_SUBMISSIONS: StoredSubmission[] = [
  {
    trackingId: 'ETIMS27-TR01-8421',
    authorName: 'Dr. Priya Sharma',
    email: 'priya.sharma@nitp.ac.in',
    phone: '+91 98350 11223',
    institution: 'NIT Patna, Dept. of CSE',
    trackId: 'track-1',
    trackTitle: 'Computer Science and Artificial Intelligence',
    paperTitle: 'Federated Vision Transformers for Rural Healthcare Diagnostics',
    fileName: 'ETIMS27_Blind_Manuscript.pdf',
    fileSize: '2.45 MB',
    submittedAt: '19 Nov 2026',
    reviewStatus: 'Under Review',
  },
  {
    trackingId: 'ETIMS27-TR02-5104',
    authorName: 'Er. Rahul Verma',
    email: 'r.verma@nsiterp.in',
    phone: '+91 94310 77889',
    institution: 'NSIT Bihta, Dept. of Civil Engg.',
    trackId: 'track-2',
    trackTitle: 'Civil Engineering and Infrastructure',
    paperTitle: 'Geopolymer Concrete Performance Under Floodplain Soil Conditions in Bihar',
    fileName: 'Geopolymer_Blind_Paper.pdf',
    fileSize: '3.12 MB',
    submittedAt: '21 Nov 2026',
    reviewStatus: 'Accepted',
  },
];

const DEMO_DELEGATES: StoredDelegate[] = [
  {
    delegateId: 'ETIMS27-FAC-3041',
    fullName: 'Dr. Ananya Mishra',
    email: 'ananya.mishra@iitp.ac.in',
    phone: '+91 99341 55410',
    institution: 'IIT Patna',
    category: 'Faculty / Academicians',
    badge: 'Faculty Delegate',
    feeAmount: '₹ 2,500',
    presentationType: 'Presenting Author (Oral / Poster)',
    paymentMode: 'UPI QR Transfer',
    utrNumber: '432819045612',
    registeredAt: '20 Nov 2026, 11:20 am',
    utrVerified: true,
  },
  {
    delegateId: 'ETIMS27-RES-6190',
    fullName: 'Amit Kumar Singh',
    email: 'amit.phd@beu.ac.in',
    phone: '+91 82104 99012',
    institution: 'Bihar Engineering University',
    category: 'Research Scholars / PG Students',
    badge: 'Research Scholar',
    feeAmount: '₹ 1,500',
    presentationType: 'Presenting Author (Oral / Poster)',
    paymentMode: 'Institutional NEFT / RTGS',
    utrNumber: 'SBIN26327891',
    registeredAt: '22 Nov 2026, 04:05 pm',
    utrVerified: false,
  },
];

function safeReadArray<T>(key: string): T[] {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

/**
 * Neutralizes spreadsheet formula injection (=, +, -, @) and quotes CSV cells cleanly.
 */
function csvCell(value: unknown): string {
  const str = String(value ?? '');
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}

function downloadCsv(filename: string, headers: string[], rows: Array<Array<unknown>>): void {
  const lines = [headers.map(csvCell).join(','), ...rows.map((r) => r.map(csvCell).join(','))];
  const blob = new Blob([lines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function parseFeeNumeric(feeAmount: string): number {
  const digits = feeAmount.replace(/[^0-9]/g, '');
  return digits ? parseInt(digits, 10) : 0;
}

const DEMO_ADMIN_EMAIL = 'admin@nsiterp.in';
const DEMO_ADMIN_PASS = 'ETIMS@2027';
const SESSION_KEY = 'etims_secretariat_auth';

export default function AdminPreviewPage() {
  const [isDesktop, setIsDesktop] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    return window.matchMedia('(min-width: 1024px)').matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(min-width: 1024px)');
    const onChange = () => setIsDesktop(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem(SESSION_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPass, setLoginPass] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);

  const [activeView, setActiveView] = useState<'submissions' | 'delegates'>('submissions');
  const [statusMap, setStatusMap] = useState<Record<string, 'Submitted' | 'Under Review' | 'Accepted'>>({});
  const [verifiedMap, setVerifiedMap] = useState<Record<string, boolean>>({});
  const [verifiedBanner, setVerifiedBanner] = useState<StoredDelegate | null>(null);
  const [cloudDelegates, setCloudDelegates] = useState<StoredDelegate[]>([]);
  const [cloudSynced, setCloudSynced] = useState<boolean>(false);
  const [syncingCloud, setSyncingCloud] = useState<boolean>(false);
  const [demoSeeded, setDemoSeeded] = useState<boolean>(false);

  const fetchCloudDelegates = useCallback(async () => {
    setSyncingCloud(true);
    try {
      const res = await fetch('/api/contact?resource=registrations', {
        headers: { 'X-Admin-Secret': DEMO_ADMIN_PASS },
      });
      if (res.ok) {
        const data = await res.json();
        if (data?.cloudSynced && Array.isArray(data.delegates)) {
          setCloudSynced(true);
          setCloudDelegates(data.delegates);
        }
      }
    } catch {
      // Ignore network errors when offline
    } finally {
      setSyncingCloud(false);
    }
  }, []);

  useEffect(() => {
    if (isAuthenticated && isDesktop) {
      fetchCloudDelegates();
    }
  }, [isAuthenticated, isDesktop, fetchCloudDelegates]);

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    if (loginEmail.trim().toLowerCase() === DEMO_ADMIN_EMAIL && loginPass === DEMO_ADMIN_PASS) {
      try {
        sessionStorage.setItem(SESSION_KEY, '1');
      } catch {
        // Ignore storage errors
      }
      setIsAuthenticated(true);
    } else {
      setLoginError('Invalid Secretariat credentials. Please contact the Conference Convenor for access.');
    }
  };

  const handleLogout = () => {
    try {
      sessionStorage.removeItem(SESSION_KEY);
    } catch {
      // Ignore storage errors
    }
    setIsAuthenticated(false);
    setLoginPass('');
  };

  const initialSubmissions = useMemo(() => {
    const merged = [
      ...safeReadArray<StoredSubmission>('etims_submissions'),
      ...safeReadArray<StoredSubmission>('etims2027_submissions'),
    ];
    return merged.filter(
      (item, idx, arr) =>
        item && typeof item.trackingId === 'string' && arr.findIndex((x) => x.trackingId === item.trackingId) === idx
    );
  }, []);

  const initialDelegates = useMemo(() => safeReadArray<StoredDelegate>('etims_delegates'), []);

  const submissions = useMemo(() => {
    const base = demoSeeded || initialSubmissions.length === 0 ? [...initialSubmissions, ...DEMO_SUBMISSIONS] : initialSubmissions;
    return base.filter(
      (item, idx, arr) => arr.findIndex((x) => x.trackingId === item.trackingId) === idx
    );
  }, [initialSubmissions, demoSeeded]);

  const delegates = useMemo(() => {
    const merged = [...cloudDelegates, ...initialDelegates];
    const base = demoSeeded || merged.length === 0 ? [...merged, ...DEMO_DELEGATES] : merged;
    return base.filter(
      (item, idx, arr) => arr.findIndex((x) => x.delegateId === item.delegateId) === idx
    );
  }, [cloudDelegates, initialDelegates, demoSeeded]);

  const totalRevenue = useMemo(
    () => delegates.reduce((sum, d) => sum + parseFeeNumeric(d.feeAmount), 0),
    [delegates]
  );

  const pendingUtrCount = useMemo(
    () =>
      delegates.filter((d) => {
        const isVerified = verifiedMap[d.delegateId] ?? d.utrVerified ?? false;
        return !isVerified;
      }).length,
    [delegates, verifiedMap]
  );

  const trackBreakdown = useMemo(
    () =>
      RESEARCH_TRACKS.map((track) => ({
        code: track.code,
        title: track.title,
        count: submissions.filter(
          (s) => s.trackId === track.id || s.trackTitle.toLowerCase().includes(track.title.toLowerCase())
        ).length,
      })),
    [submissions]
  );

  const cycleStatus = (id: string, current: 'Submitted' | 'Under Review' | 'Accepted') => {
    const next = current === 'Submitted' ? 'Under Review' : current === 'Under Review' ? 'Accepted' : 'Submitted';
    setStatusMap((prev) => ({ ...prev, [id]: next }));
  };

  const toggleUtr = (del: StoredDelegate, current: boolean) => {
    const next = !current;
    setVerifiedMap((prev) => ({ ...prev, [del.delegateId]: next }));

    const verifiedAt = next
      ? new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })
      : undefined;

    // Persist verification status back to localStorage so the delegate sees it on /registration
    try {
      const stored = safeReadArray<StoredDelegate>('etims_delegates');
      if (stored.length > 0) {
        const updated = stored.map((item) =>
          item.delegateId === del.delegateId
            ? { ...item, utrVerified: next, utrVerifiedAt: verifiedAt }
            : item
        );
        localStorage.setItem('etims_delegates', JSON.stringify(updated));
        window.dispatchEvent(new CustomEvent('etims-delegates-updated'));
      }
    } catch {
      // Ignore storage errors
    }

    // Persist verification to Secretariat Cloud API when configured
    fetch('/api/contact?resource=registrations', {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'X-Admin-Secret': DEMO_ADMIN_PASS,
      },
      body: JSON.stringify({
        delegateId: del.delegateId,
        utrVerified: next,
        utrVerifiedAt: verifiedAt,
      }),
    }).catch(() => {
      // Ignore offline errors
    });

    if (next) {
      setVerifiedBanner(del);
    } else if (verifiedBanner?.delegateId === del.delegateId) {
      setVerifiedBanner(null);
    }
  };

  const handleExportSubmissionsCsv = () => {
    downloadCsv(
      'ETIMS2027_Manuscripts_Export.csv',
      ['Tracking ID', 'Title', 'Track', 'Corresponding Author', 'Email', 'Institution', 'Status', 'Submitted At'],
      submissions.map((s) => [
        s.trackingId,
        s.paperTitle,
        s.trackTitle,
        s.authorName,
        s.email,
        s.institution || 'N/A',
        statusMap[s.trackingId] || s.reviewStatus || 'Submitted',
        s.submittedAt,
      ])
    );
  };

  const handleExportDelegatesCsv = () => {
    downloadCsv(
      'ETIMS2027_Delegates_Finance_Export.csv',
      ['Delegate ID', 'Full Name', 'Category', 'Tariff (INR)', 'Role', 'Email', 'Payment Mode', 'UTR / Ref Number', 'Finance Verified', 'Registered At'],
      delegates.map((d) => [
        d.delegateId,
        d.fullName,
        d.category,
        parseFeeNumeric(d.feeAmount),
        d.presentationType,
        d.email,
        d.paymentMode,
        d.utrNumber || 'N/A',
        (verifiedMap[d.delegateId] ?? d.utrVerified ?? false) ? 'Verified' : 'Pending Check',
        d.registeredAt,
      ])
    );
  };

  const clearDeviceDemoData = () => {
    try {
      localStorage.removeItem('etims_submissions');
      localStorage.removeItem('etims2027_submissions');
      localStorage.removeItem('etims_delegates');
      window.location.reload();
    } catch {
      // Ignore storage errors
    }
  };

  if (!isDesktop) {
    return (
      <div className="relative min-h-[75vh] bg-[#FAF8F5] text-[#1C1917] flex items-center justify-center py-12 px-4">
        <div className="w-full max-w-md rounded-3xl border border-[#BF982E]/45 bg-white p-6 shadow-xl text-center space-y-4">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#7B1123]/10 text-[#7B1123] border border-[#7B1123]/25">
            <Monitor className="h-6 w-6" />
          </div>
          <span className="inline-block rounded-full bg-[#7B1123]/10 px-3 py-0.5 text-[10px] font-mono font-bold uppercase tracking-wider text-[#7B1123]">
            Desktop / Laptop Only
          </span>
          <h1 className="font-heading text-xl font-black text-[#1C1917]">
            Secretariat Desk Unavailable on Mobile
          </h1>
          <p className="text-xs text-[#57534E] leading-relaxed">
            The Organizing Committee Secretariat &amp; Finance Desk is disabled on phone screens. Please open this portal on a desktop or laptop (1024px+) to review manuscripts, verify UTRs, or export CSV rosters.
          </p>
          <Link
            to="/"
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#7B1123] hover:bg-[#5C1324] px-5 py-2.5 text-xs font-bold text-white shadow-md transition-all"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Return to Conference Portal</span>
          </Link>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="relative min-h-[82vh] bg-[#FAF8F5] text-[#1C1917] flex items-center justify-center py-12 px-4">
        <div className="w-full max-w-md rounded-3xl border border-[#BF982E]/45 bg-white p-6 sm:p-8 shadow-xl space-y-6">
          <div className="text-center space-y-2">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#7B1123]/10 text-[#7B1123] border border-[#7B1123]/25">
              <Lock className="h-5 w-5" />
            </div>
            <span className="inline-block rounded-full bg-[#7B1123]/10 px-3 py-0.5 text-[10px] font-mono font-bold uppercase tracking-wider text-[#7B1123]">
              Restricted Access &bull; Convenor &amp; Finance Desk
            </span>
            <h1 className="font-heading text-2xl font-black text-[#1C1917]">
              Secretariat Desk Login
            </h1>
            <p className="text-xs text-[#57534E] leading-relaxed">
              Protected administrative console for reviewing blind manuscripts, verifying delegate UTR payments, and exporting rosters.
            </p>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            {loginError && (
              <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-red-600" />
                <span>{loginError}</span>
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-[#1C1917] mb-1">
                Secretariat Email
              </label>
              <input
                type="email"
                required
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                placeholder="admin@nsiterp.in"
                className="w-full rounded-xl border border-[#E7E0D6] bg-[#FAF8F5] px-3.5 py-2.5 text-xs sm:text-sm text-[#1C1917] focus:border-[#7B1123] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#1C1917] mb-1">
                Access Password
              </label>
              <div className="relative">
                <input
                  type={showPass ? 'text' : 'password'}
                  required
                  value={loginPass}
                  onChange={(e) => setLoginPass(e.target.value)}
                  placeholder="Enter Secretariat password"
                  className="w-full rounded-xl border border-[#E7E0D6] bg-[#FAF8F5] pl-3.5 pr-10 py-2.5 text-xs sm:text-sm text-[#1C1917] focus:border-[#7B1123] focus:bg-white focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#57534E] hover:text-[#1C1917] cursor-pointer"
                  aria-label={showPass ? 'Hide password' : 'Show password'}
                >
                  {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              className="w-full rounded-xl bg-[#7B1123] hover:bg-[#5C1324] py-3 text-xs sm:text-sm font-bold text-white shadow-md transition-all cursor-pointer"
            >
              Unlock Secretariat Console
            </button>
          </form>

          <div className="text-center pt-1">
            <Link to="/" className="text-xs font-mono font-bold text-[#7B1123] hover:underline">
              &larr; Return to Public Conference Portal
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="relative min-h-screen bg-[#FAF8F5] text-[#1C1917] py-10 sm:py-14">
      <Container className="relative z-10 space-y-8">
        {/* Top Banner */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-[#E7E0D6] pb-6">
          <div>
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 text-xs font-mono font-bold text-[#7B1123] hover:underline mb-3"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Back to Public Conference Portal</span>
            </Link>
            <div className="flex flex-wrap items-center gap-2 mb-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#7B1123]/10 border border-[#7B1123]/25 px-3 py-1 text-[11px] font-mono font-bold text-[#7B1123]">
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>Secretariat &amp; Convenor Operations</span>
              </span>
              <span className="rounded-full bg-[#BF982E]/15 border border-[#BF982E]/35 px-2.5 py-0.5 text-[10px] font-mono font-bold text-[#8C6D1F]">
                CONVENOR &amp; FINANCE CONSOLE
              </span>
            </div>
            <h1 className="font-heading text-2xl sm:text-4xl font-black text-[#1C1917]">
              Organizing Committee <span className="text-[#7B1123]">Secretariat Desk</span>
            </h1>
            <p className="mt-1.5 text-xs sm:text-sm text-[#57534E] max-w-2xl">
              Demonstrates how the Convenor &amp; NSIT Finance Desk review incoming blind manuscripts, verify delegate UTR payments, and export Excel-ready CSV rosters.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={fetchCloudDelegates}
              disabled={syncingCloud}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E7E0D6] bg-white px-3.5 py-2 text-xs font-bold text-[#1C1917] hover:border-[#7B1123] cursor-pointer shadow-xs disabled:opacity-60"
              title={cloudSynced ? 'Cloud Sync Active — Refresh from Server' : 'Check Cloud Registrations'}
            >
              <span className={`h-2 w-2 rounded-full ${cloudSynced ? 'bg-emerald-500' : 'bg-amber-400'}`} />
              <span>{syncingCloud ? 'Syncing...' : cloudSynced ? 'Refresh Cloud' : 'Sync Cloud'}</span>
            </button>
            {!demoSeeded && (
              <button
                type="button"
                onClick={() => setDemoSeeded(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#BF982E]/50 bg-white px-3.5 py-2 text-xs font-bold text-[#7B1123] hover:bg-[#FAF8F5] cursor-pointer shadow-xs"
              >
                <Sparkles className="h-3.5 w-3.5 text-[#BF982E]" />
                <span>Include Sample Entries</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleExportSubmissionsCsv}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#7B1123] hover:bg-[#5C1324] px-4 py-2 text-xs font-bold text-white cursor-pointer shadow-sm"
            >
              <FileSpreadsheet className="h-3.5 w-3.5 text-[#F3D993]" />
              <span>Export Manuscripts CSV</span>
            </button>
            <button
              type="button"
              onClick={handleExportDelegatesCsv}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#7B1123] bg-white hover:bg-[#7B1123] hover:text-white px-4 py-2 text-xs font-bold text-[#7B1123] cursor-pointer transition-colors"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              <span>Export Finance CSV</span>
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E7E0D6] bg-white hover:border-red-300 hover:text-red-700 px-3.5 py-2 text-xs font-bold text-[#57534E] cursor-pointer transition-colors"
              title="Lock Secretariat Console"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Lock Desk</span>
            </button>
          </div>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-2xl border border-[#E7E0D6] bg-white p-4 sm:p-5 shadow-xs">
            <div className="flex items-center justify-between text-[#7B1123] mb-2">
              <span className="text-[11px] font-mono font-bold uppercase">Manuscripts</span>
              <FileText className="h-4 w-4" />
            </div>
            <span className="font-heading text-2xl sm:text-3xl font-black text-[#1C1917] block">
              {submissions.length}
            </span>
            <span className="text-[11px] text-[#57534E]">Across 8 official tracks</span>
          </div>

          <div className="rounded-2xl border border-[#E7E0D6] bg-white p-4 sm:p-5 shadow-xs">
            <div className="flex items-center justify-between text-[#BF982E] mb-2">
              <span className="text-[11px] font-mono font-bold uppercase text-[#8C6D1F]">Delegates</span>
              <Users className="h-4 w-4" />
            </div>
            <span className="font-heading text-2xl sm:text-3xl font-black text-[#1C1917] block">
              {delegates.length}
            </span>
            <span className="text-[11px] text-[#57534E]">{REGISTRATION_CATEGORIES.length} fee categories</span>
          </div>

          <div className="rounded-2xl border border-[#E7E0D6] bg-white p-4 sm:p-5 shadow-xs">
            <div className="flex items-center justify-between text-emerald-700 mb-2">
              <span className="text-[11px] font-mono font-bold uppercase">Projected Fees</span>
              <IndianRupee className="h-4 w-4" />
            </div>
            <span className="font-heading text-2xl sm:text-3xl font-black text-emerald-700 block">
              ₹ {totalRevenue.toLocaleString('en-IN')}
            </span>
            <span className="text-[11px] text-[#57534E]">Early-bird tariff tally</span>
          </div>

          <div className="rounded-2xl border border-[#E7E0D6] bg-white p-4 sm:p-5 shadow-xs">
            <div className="flex items-center justify-between text-amber-700 mb-2">
              <span className="text-[11px] font-mono font-bold uppercase">Pending UTR</span>
              <Clock className="h-4 w-4" />
            </div>
            <span className="font-heading text-2xl sm:text-3xl font-black text-amber-700 block">
              {pendingUtrCount}
            </span>
            <span className="text-[11px] text-[#57534E]">Awaiting Finance reconciliation</span>
          </div>
        </div>

        {/* Verification Notification Toast Banner */}
        {verifiedBanner && (
          <div className="rounded-2xl border border-emerald-300 bg-emerald-50 p-4 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start sm:items-center gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white">
                <BellRing className="h-4 w-4" />
              </div>
              <div className="text-xs">
                <p className="font-bold text-emerald-950">
                  UTR Verified for {verifiedBanner.fullName} ({verifiedBanner.delegateId})
                </p>
                <p className="text-emerald-800 mt-0.5">
                  Pass status is now saved as verified on this device. Send an email confirmation with the pass details below.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <a
                href={buildDelegateEmailHref(verifiedBanner, true)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 px-3.5 py-2 text-xs font-bold text-white shadow-xs transition-colors"
              >
                <Mail className="h-3.5 w-3.5" />
                <span>Email Verified Pass</span>
              </a>
              <button
                type="button"
                onClick={() => setVerifiedBanner(null)}
                aria-label="Dismiss notification"
                className="rounded-lg p-1.5 text-emerald-800 hover:bg-emerald-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        {/* Track Breakdown Strip */}
        <div className="rounded-2xl border border-[#E7E0D6] bg-white p-5 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-heading text-base font-bold text-[#1C1917]">
              Track-Wise Submission Distribution (T1–T8)
            </h2>
            <span className="text-[11px] font-mono text-[#57534E]">Live device + demo count</span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2.5">
            {trackBreakdown.map((tb) => (
              <div
                key={tb.code}
                className="rounded-xl border border-[#E7E0D6] bg-[#FAF8F5] p-3 text-center"
              >
                <span className="text-[10px] font-mono font-bold text-[#7B1123] block">{tb.code}</span>
                <span className="font-heading text-xl font-black text-[#1C1917] block my-0.5">{tb.count}</span>
                <span className="text-[10px] text-[#57534E] line-clamp-1" title={tb.title}>
                  {tb.title}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* View Switcher & Data Table */}
        <div className="rounded-3xl border border-[#E7E0D6] bg-white shadow-sm overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E7E0D6] bg-[#FAF8F5] px-5 py-3.5">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setActiveView('submissions')}
                className={`rounded-xl px-4 py-2 text-xs font-bold cursor-pointer transition-all ${
                  activeView === 'submissions'
                    ? 'bg-[#7B1123] text-white shadow-xs'
                    : 'bg-white border border-[#E7E0D6] text-[#57534E]'
                }`}
              >
                Manuscripts ({submissions.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveView('delegates')}
                className={`rounded-xl px-4 py-2 text-xs font-bold cursor-pointer transition-all ${
                  activeView === 'delegates'
                    ? 'bg-[#7B1123] text-white shadow-xs'
                    : 'bg-white border border-[#E7E0D6] text-[#57534E]'
                }`}
              >
                Delegates &amp; Finance ({delegates.length})
              </button>
            </div>

            {(initialSubmissions.length > 0 || initialDelegates.length > 0) && (
              <button
                type="button"
                onClick={clearDeviceDemoData}
                className="inline-flex items-center gap-1 text-[11px] font-mono text-red-700 hover:underline cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Reset Device Local Submissions</span>
              </button>
            )}
          </div>

          <div className="overflow-x-auto">
            {activeView === 'submissions' ? (
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-[#FAF8F5] text-[#57534E] font-mono uppercase text-[10px] border-b border-[#E7E0D6]">
                  <tr>
                    <th className="px-5 py-3">Tracking ID</th>
                    <th className="px-5 py-3">Paper Title &amp; Track</th>
                    <th className="px-5 py-3">Corresponding Author</th>
                    <th className="px-5 py-3">Review Stage (Click to Toggle)</th>
                    <th className="px-5 py-3 text-right">Pass</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E7E0D6]">
                  {submissions.map((sub) => {
                    const status = statusMap[sub.trackingId] || sub.reviewStatus || 'Submitted';
                    return (
                      <tr key={sub.trackingId} className="hover:bg-[#FAF8F5]/70">
                        <td className="px-5 py-3.5 font-mono font-bold text-[#7B1123] whitespace-nowrap">
                          {sub.trackingId}
                        </td>
                        <td className="px-5 py-3.5 max-w-sm">
                          <div className="font-bold text-[#1C1917]">{sub.paperTitle}</div>
                          <div className="text-[11px] text-[#57534E]">{sub.trackTitle}</div>
                        </td>
                        <td className="px-5 py-3.5">
                          <div className="font-semibold text-[#1C1917]">{sub.authorName}</div>
                          <div className="text-[11px] text-[#57534E]">{sub.email}</div>
                        </td>
                        <td className="px-5 py-3.5">
                          <button
                            type="button"
                            onClick={() => cycleStatus(sub.trackingId, status)}
                            className={`rounded-full px-3 py-1 text-[10.5px] font-mono font-bold border cursor-pointer transition-all ${
                              status === 'Accepted'
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : status === 'Under Review'
                                ? 'bg-amber-50 text-amber-800 border-amber-200'
                                : 'bg-[#7B1123]/10 text-[#7B1123] border-[#7B1123]/25'
                            }`}
                          >
                            {status}
                          </button>
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <button
                            type="button"
                            onClick={() =>
                              printSubmissionPass({
                                trackingId: sub.trackingId,
                                authorName: sub.authorName,
                                email: sub.email,
                                phone: sub.phone || 'Not Provided',
                                institution: sub.institution || 'NSIT / Academic Delegate',
                                trackTitle: sub.trackTitle,
                                paperTitle: sub.paperTitle,
                                fileName: sub.fileName || `${sub.trackingId}.pdf`,
                                fileSize: sub.fileSize || '2.1 MB',
                                submittedAt: sub.submittedAt,
                              })
                            }
                            className="rounded-lg border border-[#E7E0D6] bg-white hover:border-[#7B1123] px-2.5 py-1 text-[11px] font-bold text-[#7B1123] cursor-pointer"
                          >
                            Print Pass
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            ) : (
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-[#FAF8F5] text-[#57534E] font-mono uppercase text-[10px] border-b border-[#E7E0D6]">
                  <tr>
                    <th className="px-5 py-3">Delegate ID</th>
                    <th className="px-5 py-3">Delegate &amp; Institution</th>
                    <th className="px-5 py-3">Category &amp; Fee</th>
                    <th className="px-5 py-3">UTR / Payment Check</th>
                    <th className="px-5 py-3 text-right">Pass</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E7E0D6]">
                  {delegates.map((del) => {
                    const isVerified = verifiedMap[del.delegateId] ?? del.utrVerified ?? false;
                    return (
                      <tr key={del.delegateId} className="hover:bg-[#FAF8F5]/70">
                        <td className="px-5 py-3.5 font-mono font-bold text-[#7B1123] whitespace-nowrap">
                          {del.delegateId}
                        </td>
                        <td className="px-5 py-3.5">
                          <div className="font-bold text-[#1C1917]">{del.fullName}</div>
                          <div className="text-[11px] text-[#57534E]">{del.institution}</div>
                        </td>
                        <td className="px-5 py-3.5">
                          <div className="font-bold text-[#1C1917]">{del.feeAmount}</div>
                          <div className="text-[11px] text-[#57534E]">{del.badge}</div>
                        </td>
                        <td className="px-5 py-3.5">
                          <div className="space-y-1.5">
                            <div className="font-mono text-[11px] font-bold text-[#1C1917]">
                              {del.utrNumber ? `UTR: ${del.utrNumber}` : del.paymentMode}
                            </div>
                            <button
                              type="button"
                              onClick={() => toggleUtr(del, isVerified)}
                              className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-[10.5px] font-mono font-bold border cursor-pointer transition-all ${
                                isVerified
                                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                  : 'bg-amber-50 text-amber-800 border-amber-200'
                              }`}
                            >
                              {isVerified ? (
                                <>
                                  <CheckCircle2 className="h-3 w-3" />
                                  <span>UTR Verified</span>
                                </>
                              ) : (
                                <>
                                  <Clock className="h-3 w-3" />
                                  <span>Pending Check</span>
                                </>
                              )}
                            </button>
                          </div>
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <a
                              href={buildDelegateEmailHref(del, isVerified)}
                              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-bold transition-colors ${
                                isVerified
                                  ? 'border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-600 hover:text-white'
                                  : 'border-[#E7E0D6] bg-white text-[#57534E] hover:border-[#7B1123] hover:text-[#7B1123]'
                              }`}
                              title={isVerified ? 'Email UTR Verified Pass to Delegate' : 'Email Registration Status to Delegate'}
                            >
                              <Mail className="h-3 w-3" />
                              <span>Email Pass</span>
                            </a>
                            <button
                              type="button"
                              onClick={() =>
                                printDelegatePass({
                                  delegateId: del.delegateId,
                                  fullName: del.fullName,
                                  email: del.email,
                                  phone: del.phone || '',
                                  institution: del.institution,
                                  category: del.category,
                                  badge: del.badge,
                                  feeAmount: del.feeAmount,
                                  presentationType: del.presentationType,
                                  paymentMode: del.paymentMode,
                                  utrNumber: del.utrNumber,
                                  utrVerified: isVerified,
                                  registeredAt: del.registeredAt,
                                })
                              }
                              className="rounded-lg border border-[#E7E0D6] bg-white hover:border-[#7B1123] px-2.5 py-1 text-[11px] font-bold text-[#7B1123] cursor-pointer"
                            >
                              Print Pass
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </Container>
    </div>
  );
}
