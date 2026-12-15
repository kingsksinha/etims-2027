import { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  Upload,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Download,
  Copy,
  Check,
  Building,
  User,
  Mail,
  Phone,
  Printer,
  Clock,
  ArrowLeft,
} from 'lucide-react';
import { CONVENOR, PROVISIONAL_TRACKS } from '../../utils/constants';
import { printSubmissionPass } from '../../utils/printPass';
import { guardedFetch } from '../../utils/apiGuard';

function SessionTime({expiresAt}:{expiresAt:number}){
  const remaining=()=>Math.max(0,Math.ceil((expiresAt-Date.now())/1000));
  const [seconds,setSeconds]=useState(remaining);
  useEffect(()=>{
    const timer=window.setInterval(()=>setSeconds(remaining()),1000);
    return ()=>clearInterval(timer);
  },[expiresAt]);
  return <span className={seconds<=120?'text-red-700':'text-stone-600'}>
    Sign-out in {Math.floor(seconds/60)}:{String(seconds%60).padStart(2,'0')}
  </span>;
}

interface PaperSubmissionModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultTrackId?: string;
  expiresAt?: number;
  dashboardPass?: {delegateId:string;fullName:string;email:string;phone:string;institution:string;submissionGrant?:string};
  onSubmitted?: (paper:SubmittedPaperRecord)=>void;
}

interface SubmittedPaperRecord {
  confirmationSent?: boolean;
  trackingId: string;
  authorName: string;
  coAuthors?: string[];
  email: string;
  phone: string;
  institution: string;
  trackId: string;
  trackTitle: string;
  paperTitle: string;
  abstract: string;
  fileName: string;
  fileSize: string;
  submittedAt: string;
}

export default function PaperSubmissionModal({
  isOpen,
  onClose,
  defaultTrackId,
  expiresAt,
  dashboardPass,
  onSubmitted,
}: PaperSubmissionModalProps) {
  const [delegateId, setDelegateId] = useState(dashboardPass?.delegateId || '');
  const [coAuthors,setCoAuthors]=useState<string[]>([]);
  const [authorName, setAuthorName] = useState(dashboardPass?.fullName || '');
  const [email, setEmail] = useState(dashboardPass?.email || '');
  const [phone, setPhone] = useState(dashboardPass?.phone==='Not Provided'?'':dashboardPass?.phone || '');
  const [institution, setInstitution] = useState(dashboardPass?.institution || '');
  const [trackId, setTrackId] = useState(defaultTrackId || 'track-1');
  const [paperTitle, setPaperTitle] = useState('');
  const [abstract, setAbstract] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [plagiarismAgreed, setPlagiarismAgreed] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [statusMessage, setStatusMessage] = useState('Submitting manuscript...');
  const [submittedRecord, setSubmittedRecord] = useState<SubmittedPaperRecord | null>(null);
  const [copied, setCopied] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [lookupStatus, setLookupStatus] = useState<
    'idle' | 'loading' | 'verify_required' | 'found' | 'not_found'
  >(dashboardPass ? 'found' : 'idle');
  const [maskedEmail, setMaskedEmail] = useState('');
  const [prefillOtpSent, setPrefillOtpSent] = useState(false);
  const [prefillOtpInput, setPrefillOtpInput] = useState('');
  const [prefillOtpBusy, setPrefillOtpBusy] = useState(false);
  const [prefillOtpError, setPrefillOtpError] = useState<string | null>(null);
  const [prefillDemoOtp, setPrefillDemoOtp] = useState<string | null>(null);
  const [prefillToken, setPrefillToken] = useState(dashboardPass?.submissionGrant || '');
  const [prefillVerifiedEmail, setPrefillVerifiedEmail] = useState(dashboardPass?.email.trim().toLowerCase() || '');

  const [step, setStep] = useState<1 | 2>(1);
  const [otpDigits, setOtpDigits] = useState<string[]>(['', '', '', '', '', '']);
  const [otpSending, setOtpSending] = useState(false);
  const [otpVerifying, setOtpVerifying] = useState(false);
  const [otpError, setOtpError] = useState<string | null>(null);
  const [otpLocked, setOtpLocked] = useState(false);
  const [otpExpiresSec, setOtpExpiresSec] = useState(300);
  const [cooldownSec, setCooldownSec] = useState(0);
  const [resendsUsed, setResendsUsed] = useState(0);
  const [demoOtp, setDemoOtp] = useState<string | null>(null);
  const otpInputRefs = useRef<Array<HTMLInputElement | null>>([]);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Prevent background scroll bleed & allow Escape key close when modal is active
  useEffect(() => {
    if (!isOpen) return;
    const scrollY = window.scrollY;
    document.body.style.overflow = 'hidden';
    document.body.style.touchAction = 'none';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = '';
      document.body.style.touchAction = '';
      window.removeEventListener('keydown', onKeyDown);
      window.scrollTo(0, scrollY);
    };
  }, [isOpen, onClose]);

  // Sync trackId if defaultTrackId changes
  useEffect(() => {
    if (defaultTrackId) {
      setTrackId(defaultTrackId);
    }
  }, [defaultTrackId]);

  // OTP countdown & cooldown timers
  useEffect(() => {
    if (!isOpen || step !== 2) return;
    const t = window.setInterval(() => {
      setOtpExpiresSec((prev) => (prev > 0 ? prev - 1 : 0));
      setCooldownSec((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(t);
  }, [isOpen, step]);

  // Auto-fetch & fill author details when a valid Delegate Pass ID is entered
  useEffect(() => {
    if (!isOpen || dashboardPass) return;
    const cleanId = delegateId.trim().toUpperCase();
    if (!/^ETIMS27-[A-Z0-9]+-[0-9]{4}$/.test(cleanId)) return;

    let cancelled = false;
    const timer = window.setTimeout(async () => {
      if (!cancelled) setLookupStatus('loading');
      try {
        const res = await guardedFetch(
          `/api/contact?resource=registrations&delegateId=${encodeURIComponent(cleanId)}`
        );
        const data = await res.json().catch(() => ({}));
        if (cancelled) return;
        const del = data?.delegate;
        if (res.ok && del) {
          setMaskedEmail(String(del.maskedEmail || 'registered email'));
          setPrefillOtpSent(false);
          setPrefillOtpInput('');
          setPrefillOtpError(null);
          setPrefillDemoOtp(null);
          setLookupStatus('verify_required');
        } else {
          setLookupStatus('not_found');
        }
      } catch {
        if (!cancelled) setLookupStatus('idle');
      }
    }, 300);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [isOpen, delegateId, dashboardPass]);

  const handleSendPrefillOtp = async () => {
    const cleanId = delegateId.trim().toUpperCase();
    if (!cleanId) return;
    setPrefillOtpBusy(true);
    setPrefillOtpError(null);
    try {
      const res = await guardedFetch('/api/contact?resource=delegate-prefill', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'send_otp', delegateId: cleanId }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success) {
        setPrefillOtpError(data?.message || 'Unable to send OTP right now.');
        return;
      }
      if (data.maskedEmail) setMaskedEmail(String(data.maskedEmail));
      setPrefillDemoOtp(data?.demoMode && data?.demoOtp ? String(data.demoOtp) : null);
      setPrefillOtpSent(true);
    } catch {
      setPrefillOtpError('Network error while sending OTP.');
    } finally {
      setPrefillOtpBusy(false);
    }
  };

  const handleVerifyPrefillOtp = async () => {
    const cleanId = delegateId.trim().toUpperCase();
    const code = prefillOtpInput.trim();
    if (!/^\d{6}$/.test(code)) {
      setPrefillOtpError('Enter the 6-digit code sent to your email.');
      return;
    }
    setPrefillOtpBusy(true);
    setPrefillOtpError(null);
    try {
      const res = await guardedFetch('/api/contact?resource=delegate-prefill', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'verify_otp', delegateId: cleanId, otp: code }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success || !data?.delegate) {
        setPrefillOtpError(data?.message || 'Invalid or expired code.');
        return;
      }
      const del = data.delegate;
      if (del.fullName) setAuthorName(String(del.fullName));
      if (del.email) {
        const normalized = String(del.email).trim().toLowerCase();
        setEmail(String(del.email));
        setPrefillVerifiedEmail(normalized);
      }
      if (data.verificationToken) {
        setPrefillToken(String(data.verificationToken));
      }
      if (del.phone && del.phone !== 'Not Provided') setPhone(String(del.phone));
      if (del.institution) setInstitution(String(del.institution));
      setPrefillOtpSent(false);
      setPrefillOtpInput('');
      setPrefillDemoOtp(null);
      setLookupStatus('found');
    } catch {
      setPrefillOtpError('Network error while verifying OTP.');
    } finally {
      setPrefillOtpBusy(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      const validTypes = [
        'application/pdf',
        'application/msword',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      ];
      if (
        !validTypes.includes(file.type) &&
        !file.name.endsWith('.pdf') &&
        !file.name.endsWith('.docx') &&
        !file.name.endsWith('.doc')
      ) {
        setValidationError('Please upload a valid PDF or Word document (.pdf, .docx, .doc).');
        return;
      }
      if (file.size > 3 * 1024 * 1024) {
        setValidationError('File size exceeds the 3 MB cloud upload limit.');
        return;
      }
      setSelectedFile(file);
      setValidationError(null);
    }
  };

  const abstractWordCount = abstract.trim() ? abstract.trim().split(/\s+/).length : 0;

  const sendSubmissionOtp = async (isResend = false) => {
    setValidationError(null);
    setOtpError(null);
    const cleanDelegateId = delegateId.trim().toUpperCase();
    const cleanEmail = email.trim().toLowerCase();

    if (!cleanDelegateId || !/^ETIMS27-[A-Z0-9]+-[0-9]{4}$/.test(cleanDelegateId)) {
      setValidationError('Valid Delegate Pass ID (e.g. ETIMS27-FAC-3041) is required. Please register first.');
      return;
    }
    if (!authorName.trim() || !cleanEmail || !phone.trim() || !paperTitle.trim() || !abstract.trim()) {
      setValidationError('Please complete all required fields including Phone.');
      return;
    }
    if (!/^\d{10}$/.test(phone.trim())) {
      setValidationError('Please enter a valid 10-digit mobile number.');
      return;
    }
    if (abstractWordCount < 150) {
      setValidationError(`Abstract must be at least 150 words (currently ${abstractWordCount} words).`);
      return;
    }
    if (abstractWordCount > 250) {
      setValidationError(`Abstract cannot exceed 250 words (currently ${abstractWordCount} words).`);
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setValidationError('Please enter a valid corresponding email address.');
      return;
    }
    if (!plagiarismAgreed) {
      setValidationError('Please accept the academic integrity & similarity confirmation.');
      return;
    }

    if (!isResend && prefillToken && prefillVerifiedEmail && cleanEmail === prefillVerifiedEmail) {
      setOtpSending(true);
      try {
        await finalizeSubmission(prefillToken, prefillVerifiedEmail);
      } finally {
        setOtpSending(false);
      }
      return;
    }

    if (isResend && resendsUsed >= 3) {
      setOtpError(`Maximum resend limit reached. Contact ${CONVENOR.email}.`);
      return;
    }

    setOtpSending(true);
    try {
      const res = await guardedFetch('/api/otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'send', email: cleanEmail, purpose: 'submission' }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const retrySec = typeof data?.retryAfter === 'number' ? data.retryAfter : 0;
        if (retrySec > 0) setCooldownSec(retrySec);
        const msg = data?.message || 'Unable to send verification code.';
        if (isResend) setOtpError(msg);
        else setValidationError(msg);
        return;
      }
      setOtpDigits(['', '', '', '', '', '']);
      setOtpLocked(false);
      setDemoOtp(data?.demoMode && data?.demoOtp ? String(data.demoOtp) : null);
      setOtpExpiresSec(typeof data?.expiresIn === 'number' ? data.expiresIn : 300);
      setCooldownSec(typeof data?.cooldown === 'number' ? data.cooldown : 30);
      if (isResend) setResendsUsed((n) => n + 1);
      setStep(2);
      window.setTimeout(() => otpInputRefs.current[0]?.focus(), 80);
    } catch {
      const msg = `Unable to reach verification service. Please contact ${CONVENOR.email}.`;
      if (isResend) setOtpError(msg);
      else setValidationError(msg);
    } finally {
      setOtpSending(false);
    }
  };

  const handleStep1Submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile) {
      setValidationError('Please attach your manuscript file (.pdf, .docx, or .doc) before submitting.');
      return;
    }
    void sendSubmissionOtp(false);
  };

  const finalizeSubmission = async (verificationToken: string, verifiedEmail: string) => {
    setSubmitting(true);
    setStatusMessage('Securing manuscript for double-blind peer review...');

    const trackingId = delegateId.trim().toUpperCase();

    const chosenTrack = PROVISIONAL_TRACKS.find((t) => t.id === trackId);
    const trackTitle = chosenTrack ? chosenTrack.title : 'General Track';

    const fileSizeStr = selectedFile
      ? `${(selectedFile.size / (1024 * 1024)).toFixed(2)} MB`
      : '3.40 MB (Default)';

    const now = new Date();
    const dateFormatted = now.toLocaleDateString('en-GB', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });

    const record: SubmittedPaperRecord = {
      trackingId,
      authorName: authorName.trim(),
      ...(coAuthors.length ? {coAuthors:coAuthors.map(name=>name.trim()).filter(Boolean)} : {}),
      email: verifiedEmail,
      phone: phone.trim() || 'Not Provided',
      institution: institution.trim() || 'Independent Researcher',
      trackId,
      trackTitle,
      paperTitle: paperTitle.trim(),
      abstract: abstract.trim(),
      fileName: selectedFile ? selectedFile.name : `${trackingId}_Manuscript.pdf`,
      fileSize: fileSizeStr,
      submittedAt: dateFormatted,
    };

    try {
      let fileData: string | undefined;
      let fileMimeType: string | undefined;
      if (selectedFile) {
        setStatusMessage('Uploading manuscript file to Secretariat Cloud...');
        fileMimeType = selectedFile.type || 'application/pdf';
        fileData = await new Promise<string | undefined>((resolve) => {
          const reader = new FileReader();
          reader.onload = () => {
            const res = typeof reader.result === 'string' ? reader.result : '';
            const idx = res.indexOf('base64,');
            resolve(idx >= 0 ? res.slice(idx + 7) : undefined);
          };
          reader.onerror = () => resolve(undefined);
          reader.readAsDataURL(selectedFile);
        });
      }

      const res = await guardedFetch('/api/contact?resource=submissions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...record,
          delegateId: trackingId,
          verifiedEmail,
          emailVerificationToken: verificationToken,
          ...(fileData ? { fileData, fileMimeType } : {}),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.submission?.trackingId) {
        if(data?.code==='EMAIL_NOT_VERIFIED')setPrefillToken('');
        (step===1 ? setValidationError : setOtpError)(data?.message || 'Submission failed. Please try again.');
        setSubmitting(false);
        return;
      }
      record.submittedAt = data.submission.submittedAt;
      record.confirmationSent = data.confirmationSent;
    } catch {
      (step===1 ? setValidationError : setOtpError)('Unable to reach Secretariat server. Please try again.');
      setSubmitting(false);
      return;
    }

    if(!dashboardPass) try {
      const raw = JSON.parse(localStorage.getItem('etims_submissions') || '[]');
      const existing = Array.isArray(raw) ? raw : [];
      existing.unshift(record);
      localStorage.setItem('etims_submissions', JSON.stringify(existing));
    } catch {
      // safe fallback
    }

    setSubmittedRecord(record);
    onSubmitted?.(record);
    setSubmitting(false);
  };

  const verifyAndSubmitOtp = async (code: string) => {
    if (otpLocked || otpVerifying || submitting || code.length !== 6) return;
    const cleanEmail = email.trim().toLowerCase();
    setOtpError(null);
    setOtpVerifying(true);
    try {
      const res = await guardedFetch('/api/otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'verify', email: cleanEmail, otp: code }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (data?.code === 'TOO_MANY_ATTEMPTS') {
          setOtpLocked(true);
          setOtpError(`Too many incorrect attempts. Request a new code or contact ${CONVENOR.email}.`);
        } else if (data?.code === 'EXPIRED') {
          setOtpExpiresSec(0);
          setOtpError('Code expired. Please request a new verification code.');
        } else {
          setOtpError(data?.message || 'Invalid verification code.');
        }
        setOtpDigits(['', '', '', '', '', '']);
        otpInputRefs.current[0]?.focus();
        setOtpVerifying(false);
        return;
      }
      setOtpVerifying(false);
      await finalizeSubmission(String(data.verificationToken || ''), cleanEmail);
    } catch {
      setOtpError('Verification failed due to network error. Please try again.');
      setOtpVerifying(false);
    }
  };

  const handleOtpDigitChange = (idx: number, raw: string) => {
    const digit = raw.replace(/\D/g, '').slice(-1);
    const next = [...otpDigits];
    next[idx] = digit;
    setOtpDigits(next);
    setOtpError(null);
    if (digit && idx < 5) otpInputRefs.current[idx + 1]?.focus();
    const joined = next.join('');
    if (joined.length === 6 && next.every((d) => d.length === 1)) {
      void verifyAndSubmitOtp(joined);
    }
  };

  const handleOtpKeyDown = (idx: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !otpDigits[idx] && idx > 0) {
      otpInputRefs.current[idx - 1]?.focus();
    }
  };

  const handleOtpPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (!pasted) return;
    const next = ['', '', '', '', '', ''];
    for (let i = 0; i < pasted.length; i += 1) next[i] = pasted[i];
    setOtpDigits(next);
    setOtpError(null);
    if (pasted.length === 6) {
      void verifyAndSubmitOtp(pasted);
    } else {
      otpInputRefs.current[pasted.length]?.focus();
    }
  };

  const copyTrackingId = () => {
    if (!submittedRecord) return;
    navigator.clipboard.writeText(submittedRecord.trackingId);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const downloadReceipt = () => {
    if (!submittedRecord) return;
    const slip = `=====================================================
ETIMS 2027 — OFFICIAL MANUSCRIPT SUBMISSION RECEIPT
1st National Conference on Emerging Technologies, Innovation & Multidisciplinary Studies
Netaji Subhas Institute of Technology (NSIT), Bihta, Patna
Dates: 23–24 July 2027 · Physical Mode
=====================================================

MANUSCRIPT REFERENCE ID : ${submittedRecord.trackingId}
SUBMISSION STATUS       : CONFIRMED (QUEUED FOR DOUBLE-BLIND PEER REVIEW)
DATE OF SUBMISSION      : ${submittedRecord.submittedAt} (IST)

--- AUTHOR & AFFILIATION ---
Primary Author          : ${submittedRecord.authorName}
Email Address           : ${submittedRecord.email}
Phone Number            : ${submittedRecord.phone}
Affiliated Institution  : ${submittedRecord.institution}

--- PAPER PARAMETERS ---
Target Track            : ${submittedRecord.trackTitle}
Manuscript Title        : ${submittedRecord.paperTitle}
Attached Document       : ${submittedRecord.fileName} (${submittedRecord.fileSize})

--- PEER REVIEW DIRECTIVE ---
1. Your paper has entered the formal double-blind review queue.
2. Desk triage and similarity check (< 15% threshold) are initiated.
3. Official decision notifications will be sent by 31 May 2027.
4. Camera-Ready submission deadline: 20 June 2027.

CONVENOR SECRETARIAT CONTACT:
Dr. Atif Hussain, Assistant Professor, Department of Civil Engineering
Netaji Subhas Institute of Technology (NSIT), Bihta, Patna
Email: ${CONVENOR.email} | Phone: ${CONVENOR.phone}
Official Website: https://etims2027.nsiterp.in
=====================================================`;

    const blob = new Blob([slip], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ETIMS2027_Submission_${submittedRecord.trackingId}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const resetForm = () => {
    setSubmittedRecord(null);
    setStep(1);
    setCoAuthors([]);
    setAuthorName('');
    setEmail('');
    setPrefillToken('');
    setPrefillVerifiedEmail('');
    setPhone('');
    setInstitution('');
    setPaperTitle('');
    setAbstract('');
    setSelectedFile(null);
    setPlagiarismAgreed(false);
    setOtpDigits(['', '', '', '', '', '']);
    setOtpError(null);
    setOtpLocked(false);
    setDemoOtp(null);
    setCooldownSec(0);
    setResendsUsed(0);
    setValidationError(null);
  };

  if (!isOpen) return null;

  return createPortal(
    <AnimatePresence>
      <div
        className="entry-dialog submission-dialog fixed inset-0 z-[100] flex items-center justify-center p-2.5 sm:p-4 overflow-y-auto overscroll-contain"
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-title"
      >
        {/* Solid Dark Dimming Backdrop with High Blur to prevent background bleed */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 bg-black/80 backdrop-blur-md cursor-pointer"
          aria-hidden="true"
        />

        {/* Modal Window Container — Compact & Ergonomic on Mobile Phones */}
        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 12 }}
          transition={{ type: 'spring', damping: 26, stiffness: 300 }}
          className="relative w-full max-w-xl max-h-[92vh] flex flex-col rounded-2xl sm:rounded-3xl border border-[#E7E0D6] bg-white shadow-2xl my-auto text-[#1C1917] overflow-hidden z-10 overscroll-contain"
        >
          {/* Compact Modal Header */}
          <div className="flex items-center justify-between border-b border-[#E7E0D6] px-3.5 py-2.5 sm:px-6 sm:py-3.5 bg-[#FAF8F5]">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-xl bg-[#7B1123]/10 text-[#7B1123] border border-[#7B1123]/25 shrink-0">
                <Upload className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <h3 id="modal-title" className="font-heading text-xs sm:text-base font-bold text-[#1C1917] truncate">
                  Submit a paper
                </h3>
                <span className="text-[9px] sm:text-[10px] font-mono text-[#7B1123] uppercase tracking-wider block font-semibold truncate">
                  {expiresAt ? <SessionTime expiresAt={expiresAt}/> : 'ETIMS 2027 · NSIT Bihta'}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-[#57534E] hover:text-[#1C1917] hover:bg-[#FAF8F5] border border-[#E7E0D6] transition-colors cursor-pointer shrink-0 ml-2"
              aria-label="Close Submission Dialog"
            >
              <X className="h-4 w-4" />
            </button>
          </div>



          {/* Modal Body — Compact Vertical Spacing for Mobile Screens */}
          <div className="p-3.5 sm:p-5 overflow-y-auto overscroll-contain flex-1">
            {/* SUCCESS SCREEN */}
            {submittedRecord ? (
              <motion.div
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                className="space-y-4 text-center py-2"
              >
                <div className="mx-auto flex h-12 w-12 sm:h-14 sm:w-14 items-center justify-center rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-700 shadow-xs">
                  <CheckCircle2 className="h-7 w-7 text-emerald-600" />
                </div>

                <div>
                  <span className="rounded-full bg-emerald-50 border border-emerald-200 px-3 py-0.5 text-[11px] font-mono font-bold text-emerald-700">
                    Submission Confirmed
                  </span>
                  <h3 className="font-heading text-lg sm:text-xl font-bold text-[#1C1917] mt-2">
                    Manuscript Successfully Transmitted!
                  </h3>
                  <p className="text-xs text-[#57534E] mt-0.5 max-w-sm mx-auto">
                    Your paper has entered the formal double-blind review queue of ETIMS 2027.
                  </p>
                {submittedRecord.confirmationSent === false && (
                  <p role="status" className="mt-2 text-sm text-[#7B1123]">
                    We saved your submission but could not send the email. Keep your tracking ID below. You do not need to submit again.
                  </p>
                )}
                </div>

                {/* Tracking ID Badge */}
                <div className="rounded-xl border border-[#BF982E] bg-[#FAF8F5] p-3.5 flex flex-col sm:flex-row items-center justify-between gap-2.5 text-left">
                  <div>
                    <span className="text-[10px] font-mono text-[#7B1123] uppercase block font-semibold">
                      Manuscript Tracking ID:
                    </span>
                    <span className="font-heading text-lg sm:text-xl font-black text-[#1C1917] font-mono">
                      {submittedRecord.trackingId}
                    </span>
                    <span className="text-[10px] text-[#57534E] block mt-0.5">
                      Submitted: {submittedRecord.submittedAt}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={copyTrackingId}
                    className="flex items-center gap-1.5 rounded-lg border border-[#E7E0D6] bg-white px-3 py-1.5 text-xs font-mono text-[#7B1123] hover:border-[#7B1123] transition-colors cursor-pointer shrink-0"
                  >
                    {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                    <span>{copied ? 'Copied' : 'Copy ID'}</span>
                  </button>
                </div>

                {/* Paper Summary Pill */}
                <div className="rounded-xl border border-[#E7E0D6] bg-white p-3 text-left space-y-1.5 text-xs">
                  <div>
                    <span className="text-[10px] font-mono uppercase text-[#57534E] block">Paper Title:</span>
                    <p className="font-bold text-[#1C1917] text-xs sm:text-sm line-clamp-2">{submittedRecord.paperTitle}</p>
                  </div>
                  <div className="flex flex-wrap gap-x-3 gap-y-1 pt-1.5 text-[11px] text-[#57534E] border-t border-[#E7E0D6]">
                    <span>Track: <strong className="text-[#7B1123]">{submittedRecord.trackTitle}</strong></span>
                    <span>Author: <strong className="text-[#1C1917]">{submittedRecord.authorName}</strong></span>
                  </div>
                </div>

                {/* Actions */}
                <div className="flex flex-col sm:flex-row flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => printSubmissionPass(submittedRecord)}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#7B1123] hover:bg-[#5C1324] px-4 py-2.5 text-xs font-bold text-white shadow-xs cursor-pointer transition-all"
                  >
                    <Printer className="h-3.5 w-3.5 text-[#F3D993]" />
                    <span>Print / Save PDF Pass</span>
                  </button>

                  <button
                    type="button"
                    onClick={downloadReceipt}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#7B1123]/30 bg-white hover:bg-[#FAF8F5] px-3.5 py-2.5 text-xs font-bold text-[#7B1123] cursor-pointer transition-all"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Slip (.txt)</span>
                  </button>

                  <button
                    type="button"
                    onClick={dashboardPass ? onClose : resetForm}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#E7E0D6] bg-[#FAF8F5] px-3.5 py-2.5 text-xs font-bold text-[#1C1917] hover:border-[#7B1123] cursor-pointer"
                  >
                    <span>{dashboardPass?'Back to My ETIMS':'Submit Another'}</span>
                  </button>
                </div>
              </motion.div>
            ) : step === 2 ? (
              /* STEP 2: EMAIL OTP VERIFICATION */
              <div className="space-y-4 py-2">
                <div className="rounded-2xl border border-[#E7E0D6] bg-[#FAF8F5] p-5 text-center space-y-2">
                  <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-[#7B1123]/10 text-[#7B1123] border border-[#7B1123]/25">
                    <Mail className="h-5 w-5" />
                  </div>
                  <p className="text-sm font-bold text-[#1C1917]">
                    We sent a 6-digit verification code to{' '}
                    <span className="text-[#7B1123] break-all">{email.trim().toLowerCase()}</span>
                  </p>
                  <p className="inline-flex items-center gap-1.5 text-xs font-mono font-bold text-[#57534E]">
                    <Clock className="h-3.5 w-3.5" />
                    <span>
                      {otpExpiresSec > 0
                        ? `Expires in ${Math.floor(otpExpiresSec / 60)}:${String(otpExpiresSec % 60).padStart(2, '0')}`
                        : 'Code expired — request a new one'}
                    </span>
                  </p>
                </div>

                {demoOtp && (
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 rounded-xl border border-[#BF982E]/50 bg-[#BF982E]/10 px-4 py-3 text-xs">
                    <div>
                      <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#7B1123]">
                        Demo Simulation Active
                      </p>
                      <p className="text-[#44403C]">
                        Simulated OTP:{' '}
                        <span className="font-mono text-sm font-black tracking-widest text-[#1C1917]">
                          {demoOtp}
                        </span>
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={otpVerifying || submitting || otpLocked || otpExpiresSec === 0}
                      onClick={() => {
                        const chars = demoOtp.slice(0, 6).split('');
                        if (chars.length === 6) {
                          setOtpDigits(chars);
                          setOtpError(null);
                          void verifyAndSubmitOtp(demoOtp);
                        }
                      }}
                      className="shrink-0 rounded-lg bg-[#7B1123] hover:bg-[#5C1324] px-3 py-1.5 font-mono text-[11px] font-bold text-white cursor-pointer disabled:opacity-50"
                    >
                      Auto-fill &amp; Submit
                    </button>
                  </div>
                )}

                {otpError && (
                  <div className="rounded-xl border border-red-200 bg-red-50 p-2.5 text-xs text-red-700 flex items-center gap-2">
                    <AlertCircle className="h-4 w-4 text-red-600 shrink-0" />
                    <span>{otpError}</span>
                  </div>
                )}

                <div className="flex items-center justify-center gap-1.5 sm:gap-3">
                  {otpDigits.map((digit, idx) => (
                    <input
                      key={idx}
                      ref={(el) => {
                        otpInputRefs.current[idx] = el;
                      }}
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      maxLength={1}
                      disabled={otpLocked || otpVerifying || submitting || otpExpiresSec === 0}
                      value={digit}
                      onChange={(e) => handleOtpDigitChange(idx, e.target.value)}
                      onKeyDown={(e) => handleOtpKeyDown(idx, e)}
                      onPaste={handleOtpPaste}
                      aria-label={`Verification digit ${idx + 1} of 6`}
                      className="h-11 w-10 sm:h-12 sm:w-12 rounded-xl border-2 border-[#E7E0D6] bg-[#FAF8F5] text-center font-mono text-lg font-black text-[#1C1917] focus:border-[#7B1123] focus:bg-white focus:outline-none disabled:opacity-50"
                    />
                  ))}
                </div>

                {(otpVerifying || submitting) && (
                  <div className="flex items-center justify-center gap-2 text-xs font-mono text-[#7B1123]">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>{otpVerifying ? 'Verifying code...' : statusMessage}</span>
                  </div>
                )}

                <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2 border-t border-[#E7E0D6] text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      setStep(1);
                      setOtpError(null);
                      setDemoOtp(null);
                      setCooldownSec(0);
                    }}
                    className="inline-flex items-center gap-1.5 font-bold text-[#57534E] hover:text-[#7B1123] cursor-pointer"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    <span>Edit details / email</span>
                  </button>

                  <button
                    type="button"
                    disabled={cooldownSec > 0 || resendsUsed >= 3 || otpSending}
                    onClick={() => void sendSubmissionOtp(true)}
                    className="font-mono font-bold text-[#7B1123] hover:underline disabled:text-[#A8A29E] disabled:no-underline cursor-pointer disabled:cursor-not-allowed"
                  >
                    {resendsUsed >= 3
                      ? 'Max resends reached'
                      : cooldownSec > 0
                      ? `Resend Code (${cooldownSec}s)`
                      : 'Resend Code'}
                  </button>
                </div>
              </div>
            ) : (
              /* COMPACT FORM SCREEN (STEP 1) */
              <form onSubmit={handleStep1Submit} className="space-y-3 sm:space-y-3.5">
                {validationError && (
                  <div className="rounded-xl border border-red-200 bg-red-50 p-2.5 text-xs text-red-700 flex items-center gap-2">
                    <AlertCircle className="h-4 w-4 text-red-600 shrink-0" />
                    <span>{validationError}</span>
                  </div>
                )}

                {/* Section 0: Registered Delegate ID */}
                <div className="rounded-xl border border-[#BF982E]/45 bg-[#FAF8F5] p-3 space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="text-[11px] font-mono font-bold uppercase text-[#7B1123]">
                      Registered Delegate Pass ID *
                    </label>
                    {!dashboardPass && <Link
                      to="/registration"
                      onClick={onClose}
                      className="text-[11px] font-bold text-[#7B1123] hover:underline"
                    >
                      Not registered yet? Register first &rarr;
                    </Link>}
                  </div>
                  <input
                    type="text"
                    required
                    readOnly={!!dashboardPass} aria-label="Registered delegate pass ID" value={delegateId}
                    onChange={(e) => {
                      const next = e.target.value.toUpperCase();
                      setDelegateId(next);
                      setPrefillOtpSent(false);
                      setPrefillOtpError(null);
                      setPrefillToken('');
                      setPrefillVerifiedEmail('');
                      if (!/^ETIMS27-[A-Z0-9]+-[0-9]{4}$/.test(next.trim())) {
                        setLookupStatus('idle');
                      }
                    }}
                    placeholder="ETIMS27-FAC-3041"
                    className={`w-full rounded-xl border bg-white px-3 py-2 font-mono text-xs font-bold text-[#1C1917] placeholder:font-normal placeholder:text-[#57534E]/60 focus:outline-none focus:ring-1 ${
                      delegateId.trim().length >= 5 &&
                      !/^ETIMS27-[A-Z0-9]+-[0-9]{4}$/.test(delegateId.trim()) &&
                      (!'ETIMS27-'.startsWith(delegateId.trim()) || delegateId.trim().length > 18)
                        ? 'border-red-400 focus:border-red-500 focus:ring-red-500'
                        : 'border-[#E7E0D6] focus:border-[#7B1123] focus:ring-[#7B1123]'
                    }`}
                  />
                  {delegateId.trim().length >= 5 &&
                    !/^ETIMS27-[A-Z0-9]+-[0-9]{4}$/.test(delegateId.trim()) &&
                    (!'ETIMS27-'.startsWith(delegateId.trim()) || delegateId.trim().length > 18) && (
                      <p className="text-[11px] font-medium text-red-600">
                        Invalid Delegate Pass ID format. Expected e.g. <span className="font-mono font-bold">ETIMS27-FAC-3041</span>.
                      </p>
                    )}
                  {lookupStatus === 'loading' && (
                    <p className="inline-flex items-center gap-1.5 text-[11px] font-mono text-[#57534E]">
                      <Loader2 className="h-3 w-3 animate-spin text-[#7B1123]" />
                      <span>Checking Delegate Pass ID...</span>
                    </p>
                  )}
                  {lookupStatus === 'verify_required' && (
                    <div className="rounded-xl border border-[#BF982E]/40 bg-white p-2.5 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[11px] font-mono text-[#1C1917]">
                          Pass ID found (<strong className="text-[#7B1123]">{maskedEmail}</strong>)
                        </span>
                        {!prefillOtpSent && (
                          <button
                            type="button"
                            disabled={prefillOtpBusy}
                            onClick={() => void handleSendPrefillOtp()}
                            className="rounded-lg bg-[#7B1123] hover:bg-[#5C1324] px-2.5 py-1 text-[11px] font-bold text-white cursor-pointer disabled:opacity-50"
                          >
                            {prefillOtpBusy ? 'Sending OTP...' : 'Verify OTP to Auto-Fill'}
                          </button>
                        )}
                      </div>
                      {prefillOtpSent && (
                        <div className="space-y-1.5">
                          {prefillDemoOtp && (
                            <p className="text-[10px] font-mono text-[#8C6D1F]">
                              Demo OTP: <strong>{prefillDemoOtp}</strong>
                            </p>
                          )}
                          <div className="flex items-center gap-2">
                            <input
                              type="text"
                              inputMode="numeric"
                              maxLength={6}
                              value={prefillOtpInput}
                              onChange={(e) =>
                                setPrefillOtpInput(e.target.value.replace(/\D/g, '').slice(0, 6))
                              }
                              placeholder="Enter 6-digit OTP"
                              aria-label="6-digit OTP to unlock delegate details"
                              className="w-36 rounded-lg border border-[#E7E0D6] bg-[#FAF8F5] px-2.5 py-1 font-mono text-xs font-bold tracking-widest text-[#1C1917] focus:border-[#7B1123] focus:bg-white focus:outline-none"
                            />
                            <button
                              type="button"
                              disabled={prefillOtpBusy || prefillOtpInput.length !== 6}
                              onClick={() => void handleVerifyPrefillOtp()}
                              className="rounded-lg bg-[#7B1123] hover:bg-[#5C1324] px-3 py-1 text-[11px] font-bold text-white cursor-pointer disabled:opacity-50"
                            >
                              {prefillOtpBusy ? 'Verifying...' : 'Unlock Details'}
                            </button>
                          </div>
                        </div>
                      )}
                      {prefillOtpError && (
                        <p className="text-[11px] font-mono text-red-700">{prefillOtpError}</p>
                      )}
                    </div>
                  )}
                  {lookupStatus === 'found' && (
                    <p className="inline-flex items-center gap-1.5 text-[11px] font-mono font-bold text-emerald-700">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>{dashboardPass?'My ETIMS · Details filled from your pass.':'Verified — author details auto-filled.'}</span>
                    </p>
                  )}
                  {lookupStatus === 'not_found' && (
                    <p className="inline-flex items-center gap-1.5 text-[11px] font-mono font-bold text-amber-800">
                      <AlertCircle className="h-3.5 w-3.5" />
                      <span>Delegate Pass ID not found in cloud registry. Please register first.</span>
                    </p>
                  )}
                </div>

                {/* Section 1: Author Information */}
                <div>
                  <span className="text-[10px] sm:text-[11px] font-mono uppercase text-[#7B1123] font-bold block mb-1.5">
                    01 // Author & Affiliation
                  </span>
                  <div className="grid gap-2 sm:grid-cols-2">
                    <div>
                      <label className="text-[11px] font-semibold text-[#1C1917] mb-0.5 block">
                        Full Name *
                      </label>
                      <div className="relative">
                        <User className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#57534E]" />
                        <input
                          type="text"
                          required
                          placeholder="e.g. Dr. Rajesh Kumar"
                          aria-label="Full name" value={authorName}
                          onChange={(e) => setAuthorName(e.target.value)}
                          className="w-full rounded-xl border border-[#E7E0D6] bg-[#FAF8F5] pl-8 pr-2.5 py-1.5 sm:py-2 text-xs text-[#1C1917] placeholder:text-[#57534E]/60 focus:bg-white focus:border-[#7B1123] focus:outline-none focus:ring-1 focus:ring-[#7B1123]"
                        />
                      </div>
                    </div>



                    <div>
                      <label className="text-[11px] font-semibold text-[#1C1917] mb-0.5 block">
                        Email Address *
                      </label>
                      <div className="relative">
                        <Mail className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#57534E]" />
                        <input
                          type="email"
                          required
                          placeholder="author@institution.edu"
                          readOnly={!!dashboardPass} aria-label="Email address" value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          className="w-full rounded-xl border border-[#E7E0D6] bg-[#FAF8F5] pl-8 pr-2.5 py-1.5 sm:py-2 text-xs text-[#1C1917] placeholder:text-[#57534E]/60 focus:bg-white focus:border-[#7B1123] focus:outline-none focus:ring-1 focus:ring-[#7B1123]"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="grid gap-2 sm:grid-cols-2 mt-2">
                    <div>
                      <label className="text-[11px] font-semibold text-[#1C1917] mb-0.5 block">
                        Phone *
                      </label>
                      <div className="relative">
                        <Phone className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#57534E]" />
                        <input
                          type="tel"
                          inputMode="numeric"
                          pattern="[0-9]{10}"
                          maxLength={10}
                          required
                          placeholder="9876543210"
                          aria-label="Phone" value={phone}
                          onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                          className="w-full rounded-xl border border-[#E7E0D6] bg-[#FAF8F5] pl-8 pr-2.5 py-1.5 sm:py-2 font-mono text-xs text-[#1C1917] placeholder:font-sans placeholder:text-[#57534E]/60 focus:bg-white focus:border-[#7B1123] focus:outline-none focus:ring-1 focus:ring-[#7B1123]"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="text-[11px] font-semibold text-[#1C1917] mb-0.5 block">
                        Affiliated University / College *
                      </label>
                      <div className="relative">
                        <Building className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#57534E]" />
                        <input
                          type="text"
                          required
                          placeholder="Department and institution"
                          aria-label="Institution" value={institution}
                          onChange={(e) => setInstitution(e.target.value)}
                          className="w-full rounded-xl border border-[#E7E0D6] bg-[#FAF8F5] pl-8 pr-2.5 py-1.5 sm:py-2 text-xs text-[#1C1917] placeholder:text-[#57534E]/60 focus:bg-white focus:border-[#7B1123] focus:outline-none focus:ring-1 focus:ring-[#7B1123]"
                        />
                      </div>
                    </div>
                    <fieldset className="authors">
                      <legend className="font-semibold">Co-authors (optional)</legend>
                      {coAuthors.map((name,i)=><div key={i}>
                        <input aria-label={'Co-author '+(i+1)} placeholder="Full name" maxLength={120} required pattern=".*\S.*" value={name}
                          onChange={e=>setCoAuthors(coAuthors.map((n,j)=>i===j?e.target.value:n))}/>
                        <button type="button" onClick={()=>setCoAuthors(coAuthors.filter((_,j)=>i!==j))}>Remove</button>
                      </div>)}
                      {coAuthors.length<20 && <button type="button" onClick={()=>setCoAuthors([...coAuthors,''])}>+ Add co-author</button>}
                      <p>Enter names in manuscript order. Each attending co-author registers separately.</p>
                    </fieldset>
                  </div>
                </div>

                {/* Section 2: Track & Manuscript Details */}
                <div className="pt-2 border-t border-[#E7E0D6]">
                  <span className="text-[10px] sm:text-[11px] font-mono uppercase text-[#7B1123] font-bold block mb-1.5">
                    02 // Research Track & Paper Title
                  </span>

                  <div>
                    <label className="text-[11px] font-semibold text-[#1C1917] mb-0.5 block">
                      Target Thematic Track *
                    </label>
                    <div className="track-choice">
                    <select
                      aria-label="Research track" value={trackId}
                      onChange={(e) => setTrackId(e.target.value)}
                      className="w-full rounded-xl border border-[#E7E0D6] bg-[#FAF8F5] px-3 py-1.5 sm:py-2 text-xs text-[#1C1917] focus:bg-white focus:border-[#7B1123] focus:outline-none focus:ring-1 focus:ring-[#7B1123]"
                    >
                      {PROVISIONAL_TRACKS.map((track) => (
                        <option key={track.id} value={track.id}>
                          {track.code} – {track.title}
                        </option>
                      ))}
                    </select>
                    <span className="sm:hidden" aria-hidden="true">
                      {PROVISIONAL_TRACKS.find(t=>t.id===trackId)?.title || 'Select a research track'}
                    </span>
                    </div>
                  </div>

                  <div className="mt-2">
                    <label className="text-[11px] font-semibold text-[#1C1917] mb-0.5 block">
                      Manuscript Title *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="Full manuscript title"
                      aria-label="Manuscript title" value={paperTitle}
                      onChange={(e) => setPaperTitle(e.target.value)}
                      className="w-full rounded-xl border border-[#E7E0D6] bg-[#FAF8F5] px-3 py-1.5 sm:py-2 text-xs text-[#1C1917] placeholder:text-[#57534E]/60 focus:bg-white focus:border-[#7B1123] focus:outline-none focus:ring-1 focus:ring-[#7B1123]"
                    />
                  </div>

                  <div className="mt-2">
                    <div className="flex items-center justify-between mb-0.5">
                      <label className="text-[11px] font-semibold text-[#1C1917] block">
                        Abstract (150–250 words) *
                      </label>
                      <span
                        className={`text-[10px] font-mono font-bold ${
                          abstractWordCount > 250
                            ? 'text-red-600'
                            : abstractWordCount >= 150
                              ? 'text-emerald-700'
                              : 'text-amber-700'
                        }`}
                      >
                        {abstractWordCount} / 150–250 words
                      </span>
                    </div>
                    <textarea
                      required
                      rows={3}
                      placeholder="Summarise your aims, methods and findings."
                      aria-label="Abstract" value={abstract}
                      onChange={(e) => setAbstract(e.target.value)}
                      className="w-full rounded-xl border border-[#E7E0D6] bg-[#FAF8F5] p-2.5 text-xs text-[#1C1917] placeholder:text-[#57534E]/60 focus:bg-white focus:border-[#7B1123] focus:outline-none focus:ring-1 focus:ring-[#7B1123] leading-relaxed resize-none"
                    />
                  </div>
                </div>

                {/* Section 3: File Upload Dropzone (Compact) */}
                <div className="pt-2 border-t border-[#E7E0D6]">
                  <span className="text-[10px] sm:text-[11px] font-mono uppercase text-[#7B1123] font-bold block mb-1.5">
                    03 // Attach Manuscript (PDF / DOCX) *
                  </span>

                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                    onChange={handleFileChange}
                    className="hidden"
                  />

                  <div
                    onClick={() => fileInputRef.current?.click()}
                    className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-[#E7E0D6] bg-[#FAF8F5] p-3 sm:p-4 hover:border-[#7B1123] hover:bg-white transition-all cursor-pointer text-center group"
                  >
                    <Upload className="h-5 w-5 text-[#7B1123] group-hover:scale-110 transition-transform mb-1" />
                    {selectedFile ? (
                      <div className="space-y-0.5">
                        <span className="text-xs font-bold text-[#7B1123] block truncate max-w-xs">
                          {selectedFile.name}
                        </span>
                        <span className="text-[10px] text-[#57534E] font-mono">
                          {(selectedFile.size / (1024 * 1024)).toFixed(2)} MB &bull; Tap to change
                        </span>
                      </div>
                    ) : (
                      <div className="space-y-0.5">
                        <span className="text-xs font-semibold text-[#1C1917] block">
                          Tap to select manuscript file
                        </span>
                        <span className="text-[10px] text-[#57534E] font-mono">
                          PDF, DOCX (Max 25 MB) &bull; Mask names for blind review
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Academic Integrity Checkbox */}
                <div className="pt-1 flex items-start gap-2">
                  <input
                    type="checkbox"
                    id="plagiarismAgreed"
                    checked={plagiarismAgreed}
                    onChange={(e) => setPlagiarismAgreed(e.target.checked)}
                    className="h-3.5 w-3.5 rounded border-[#E7E0D6] text-[#7B1123] focus:ring-[#7B1123] mt-0.5 cursor-pointer"
                  />
                  <label htmlFor="plagiarismAgreed" className="text-[11px] text-[#57534E] cursor-pointer leading-tight">
                    I certify original unpublished research adhering to standard IEEE/Springer format (&lt; 15% similarity).
                  </label>
                </div>

                {/* Submit Action Button */}
                {(() => {
                  const prefillVerified = Boolean(
                    prefillToken &&
                      prefillVerifiedEmail &&
                      email.trim().toLowerCase() === prefillVerifiedEmail
                  );
                  return (
                    <div className="pt-2">
                      <button
                        type="submit"
                        disabled={otpSending}
                        className="w-full flex items-center justify-center gap-2 rounded-xl bg-[#7B1123] hover:bg-[#5C1324] py-2.5 sm:py-3 text-xs sm:text-sm font-bold text-white shadow-md transition-all active:scale-[0.99] cursor-pointer disabled:opacity-60"
                      >
                        {otpSending ? (
                          <>
                            <Loader2 className="h-4 w-4 animate-spin" />
                            <span>{prefillVerified ? 'Submitting Manuscript...' : 'Sending Verification Code...'}</span>
                          </>
                        ) : prefillVerified ? (
                          <>
                            <Upload className="h-4 w-4" />
                            <span>Submit Manuscript</span>
                          </>
                        ) : (
                          <>
                            <Mail className="h-4 w-4" />
                            <span>Send Verification Code &amp; Submit</span>
                          </>
                        )}
                      </button>
                      <p className="text-[10px] text-center text-[#57534E] mt-1.5 font-mono">
                        Secretariat Desk: {CONVENOR.email} &bull; {CONVENOR.phone}
                      </p>
                    </div>
                  );
                })()}
              </form>
            )}
          </div>
        </motion.div>
      </div>
    </AnimatePresence>,
    document.body
  );
}
