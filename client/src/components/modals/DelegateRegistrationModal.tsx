import { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import QRCode from 'qrcode';
import {
  X,
  CreditCard,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Download,
  Copy,
  Check,
  QrCode,
  Sparkles,
  Mail,
  Printer,
  Landmark,
  ShieldCheck,
  ArrowLeft,
  Clock,
  Upload,
} from 'lucide-react';
import {
  REGISTRATION_CATEGORIES as DEFAULT_REGISTRATION_CATEGORIES,
  CONFERENCE,
  HOST_INSTITUTION,
  CONVENOR,
} from '../../utils/constants';
import { printDelegatePass, printFeeReceipt } from '../../utils/printPass';
import { guardedFetch } from '../../utils/apiGuard';
import { useSiteConfig } from '../../context/SiteConfigContext';

interface DelegateRegistrationModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultCategory?: string;
}

interface SubmittedDelegateRecord {
  confirmationSent?: boolean;
  delegateId: string;
  fullName: string;
  email: string;
  phone: string;
  institution: string;
  category: string;
  badge: string;
  feeAmount: string;
  presentationType: string;
  paymentMode: string;
  utrNumber?: string;
  registeredAt: string;
  emailVerified?: boolean;
}

function buildUpiQrModules(payload: string): { size: number; rects: Array<{ x: number; y: number }> } {
  const qr = QRCode.create(payload, { errorCorrectionLevel: 'M' });
  const { size, data } = qr.modules;
  const rects: Array<{ x: number; y: number }> = [];
  for (let r = 0; r < size; r += 1) {
    for (let c = 0; c < size; c += 1) {
      if (data[r * size + c]) {
        rects.push({ x: c + 2, y: r + 2 });
      }
    }
  }
  return { size: size + 4, rects };
}

const matchCategoryIndex = (catName?: string): number => {
  if (!catName) return 0;
  const target = catName.toLowerCase().trim();
  const found = DEFAULT_REGISTRATION_CATEGORIES.findIndex((c) => {
    const cName = c.category.toLowerCase();
    const bName = c.badge.toLowerCase();
    return (
      cName === target ||
      cName.includes(target) ||
      target.includes(cName) ||
      bName === target ||
      bName.includes(target) ||
      target.includes(bName)
    );
  });
  return found !== -1 ? found : 0;
};

function formatMmSs(totalSec: number): string {
  const s = Math.max(0, totalSec);
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export default function DelegateRegistrationModal({
  isOpen,
  onClose,
  defaultCategory,
}: DelegateRegistrationModalProps) {
  const { categories: REGISTRATION_CATEGORIES, paymentInfo, isEarlyFeeActive, registrationStatus, refresh } = useSiteConfig();
  const ETIMS_UPI_ID = paymentInfo.upiId;
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [selectedCategoryIdx, setSelectedCategoryIdx] = useState<number>(() =>
    matchCategoryIndex(defaultCategory)
  );

  // Step 1 fields
  const draftKey='etims.registration.draft.v1';
  const [draftMsg,setDraftMsg]=useState('');
  const [hasDraft,setHasDraft]=useState(()=>{
    try{return !!sessionStorage.getItem(draftKey)}catch{return false}
  });
  function clearDraft(){
    try{sessionStorage.removeItem(draftKey);setHasDraft(false);setDraftMsg('Draft removed.')}
    catch{setDraftMsg('Browser storage is unavailable.')}
  }
  function saveDraft(){
    try{
      sessionStorage.setItem(draftKey,JSON.stringify({fullName,email,phone,institution,presentationType,category:selectedCat.category}));
      setHasDraft(true);setDraftMsg('Saved in this tab. Save again after editing.');
    }catch{setDraftMsg('Unable to save. Check browser storage settings.')}
  }
  function resumeDraft(){
    try{
      const d=JSON.parse(sessionStorage.getItem(draftKey)||'null');
      const idx=REGISTRATION_CATEGORIES.findIndex(c=>c.category===d.category);
      if(idx<0 || ![d.fullName,d.email,d.phone,d.institution].every(v=>typeof v==='string'))throw Error();
      setFullName(d.fullName);setEmail(d.email);setPhone(d.phone);setInstitution(d.institution);
      setPresentationType(d.presentationType==='attendee'?'attendee':'presenting');
      setSelectedCategoryIdx(idx);setPhotoDataUrl('');setPhotoName('');setVerificationToken('');setVerifiedEmail('');
      setOtpDigits(['','','','','','']);setUtrNumber('');setPayerName('');setPaymentProof(null);
      setDraftMsg('Draft restored. Check current fees and reattach your photo.');
    }catch{setDraftMsg('Draft unavailable or category changed. Please start again.')}
  }
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [institution, setInstitution] = useState('');
  const [preferredMode, setPresentationType] = useState<'presenting' | 'attendee'>('presenting');
  const [photoDataUrl, setPhotoDataUrl] = useState<string>('');
  const [photoName, setPhotoName] = useState<string>('');

  // Step 2 OTP state
  const [otpDigits, setOtpDigits] = useState<string[]>(['', '', '', '', '', '']);
  const [otpSending, setOtpSending] = useState(false);
  const [otpVerifying, setOtpVerifying] = useState(false);
  const [otpError, setOtpError] = useState<string | null>(null);
  const [otpShake, setOtpShake] = useState(false);
  const [otpLocked, setOtpLocked] = useState(false);
  const [otpExpiresSec, setOtpExpiresSec] = useState(300);
  const [cooldownSec, setCooldownSec] = useState(0);
  const [resendsUsed, setResendsUsed] = useState(0);
  const [verificationToken, setVerificationToken] = useState('');
  const [verifiedEmail, setVerifiedEmail] = useState('');
  const [demoOtp, setDemoOtp] = useState<string | null>(null);

  // Step 3 Payment & Submission state
  const [paymentMode, setPaymentMode] = useState<'upi' | 'neft' | 'desk'>('upi');
  const [payerName, setPayerName] = useState('');
  const [utrNumber, setUtrNumber] = useState('');
  const [paymentProof, setPaymentProof] = useState<{
    name: string;
    mimeType: string;
    dataUrl: string;
  } | null>(null);
  const [copiedUpi, setCopiedUpi] = useState(false);
  const [termsAgreed, setTermsAgreed] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [statusMessage, setStatusMessage] = useState('Processing registration...');
  const [submittedRecord, setSubmittedRecord] = useState<SubmittedDelegateRecord | null>(null);
  const [copied, setCopied] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  const otpInputRefs = useRef<Array<HTMLInputElement | null>>([]);
  const nameInputRef = useRef<HTMLInputElement | null>(null);
  const utrInputRef = useRef<HTMLInputElement | null>(null);

  const handleRequestClose = useCallback(() => {
    if (!submittedRecord && step > 1) {
      const ok = window.confirm('Leave registration? Your verification progress will be lost.');
      if (!ok) return;
    }
    onClose();
  }, [submittedRecord, step, onClose]);

  const exact=REGISTRATION_CATEGORIES.findIndex(c=>c.category===defaultCategory);
  useEffect(() => {
    if (isOpen) {
      if (defaultCategory) {
        setSelectedCategoryIdx(exact>=0 ? exact : matchCategoryIndex(defaultCategory));
      }
      setValidationError(null);
    }
  }, [isOpen, defaultCategory, exact]);

  // Focus management on step change
  useEffect(() => {
    if (!isOpen || submittedRecord) return;
    const t = window.setTimeout(() => {
      if (step === 1) {
        if(window.matchMedia('(max-width:639px)').matches)
          document.getElementById('registration-heading')?.focus({preventScroll:true});
        else nameInputRef.current?.focus();
      }
      else if (step === 2) otpInputRefs.current[0]?.focus();
      else if (step === 3) utrInputRef.current?.focus();
    }, 80);
    return () => window.clearTimeout(t);
  }, [isOpen, step, submittedRecord]);

  // OTP countdown & cooldown timers
  useEffect(() => {
    if (!isOpen || step !== 2) return;
    const timer = window.setInterval(() => {
      setOtpExpiresSec((prev) => (prev > 0 ? prev - 1 : 0));
      setCooldownSec((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isOpen, step]);

  // Cooldown timer for Step 1 rate-limit display
  useEffect(() => {
    if (!isOpen || step !== 1 || cooldownSec <= 0) return;
    const timer = window.setInterval(() => {
      setCooldownSec((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isOpen, step, cooldownSec]);

  // Lock background body scroll & Escape handler
  useEffect(() => {
    if (!isOpen) return;
    const originalOverflow = document.body.style.overflow;
    const originalTouchAction = document.body.style.touchAction;
    document.body.style.overflow = 'hidden';
    document.body.style.touchAction = 'none';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleRequestClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = originalOverflow;
      document.body.style.touchAction = originalTouchAction;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, handleRequestClose]);

  const selectedCat = REGISTRATION_CATEGORIES[selectedCategoryIdx] || REGISTRATION_CATEGORIES[0];
  const attendeeOnly = selectedCat.category === 'Non-presenting Co-author / Attendee';
  const presentationType = attendeeOnly ? 'attendee' : preferredMode;
  const activeFee = isEarlyFeeActive ? selectedCat.earlyFormatted : selectedCat.regularFormatted;
  const paymentTerms = JSON.stringify([activeFee,paymentInfo]);
  const [acceptedTerms,acceptTerms]=useState('');
  const [checkingFee,checkFee]=useState(false);
  const checkPayment=async()=>{
    checkFee(true);
    const ok=await refresh();
    acceptTerms(ok?paymentTerms:'');
    checkFee(false);
  };
  const activeTariffLabel = isEarlyFeeActive ? 'Early Bird' : 'Regular';
  const numericFee = activeFee.replace(/[^0-9]/g, '') || '1500';
  const upiUri = `upi://pay?pa=${encodeURIComponent(ETIMS_UPI_ID)}&pn=${encodeURIComponent(
    'ETIMS 2027 NSIT Bihta'
  )}&am=${encodeURIComponent(numericFee)}&cu=INR&tn=${encodeURIComponent(
    `ETIMS2027 - ${(fullName.trim() || selectedCat.badge).slice(0, 32)}`
  )}`;
  const upiQr = useMemo(() => buildUpiQrModules(upiUri), [upiUri]);

  const handleCopyUpi = () => {
    navigator.clipboard.writeText(ETIMS_UPI_ID);
    setCopiedUpi(true);
    setTimeout(() => setCopiedUpi(false), 2000);
  };

  const handlePaymentProofChange = (file: File | undefined) => {
    if (!file) return;
    setValidationError(null);
    const allowed = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp', 'application/pdf'];
    if (!allowed.includes(file.type)) {
      setValidationError('Payment proof must be a PNG, JPG, WebP image or PDF.');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setValidationError('Payment proof file must be 2 MB or smaller.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      if (result) {
        setPaymentProof({ name: file.name, mimeType: file.type, dataUrl: result });
      }
    };
    reader.readAsDataURL(file);
  };

  const triggerSendOtp = async (isResend = false) => {
    const cleanEmail = email.trim().toLowerCase();
    setValidationError(null);
    setOtpError(null);

    if (!fullName.trim() || !cleanEmail || !phone.trim() || !institution.trim()) {
      setValidationError('Please fill in all required delegate fields including phone number.');
      return;
    }
    if (!/^\d{10}$/.test(phone.trim())) {
      setValidationError('Please enter a valid 10-digit mobile number.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setValidationError('Please enter a valid email address.');
      return;
    }
    if (isResend && resendsUsed >= 3) {
      setOtpError('Maximum resend limit (3) reached. Please contact etims2027@nsiterp.in.');
      return;
    }

    setOtpSending(true);
    try {
      const res = await guardedFetch('/api/otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'send', email: cleanEmail }),
      });
      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        const retrySec = typeof data?.retryAfter === 'number' ? data.retryAfter : 0;
        if (retrySec > 0) setCooldownSec(retrySec);
        const msg = data?.message || 'Unable to send verification code. Please try again.';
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
    } catch {
      const msg = `Unable to reach verification service. Please try again or contact ${CONVENOR.email}.`;
      if (isResend) setOtpError(msg);
      else setValidationError(msg);
    } finally {
      setOtpSending(false);
    }
  };

  const submitVerifyOtp = async (code: string) => {
    if (otpLocked || otpVerifying || code.length !== 6) return;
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
        setOtpShake(true);
        window.setTimeout(() => setOtpShake(false), 400);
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
        return;
      }

      setVerificationToken(String(data.verificationToken || ''));
      setVerifiedEmail(cleanEmail);
      setValidationError(null);
      setStep(3);
      await checkPayment();
    } catch {
      setOtpError(`Verification failed due to network error. Please try again.`);
    } finally {
      setOtpVerifying(false);
    }
  };

  const handleOtpDigitChange = (index: number, rawVal: string) => {
    const digit = rawVal.replace(/\D/g, '').slice(-1);
    const next = [...otpDigits];
    next[index] = digit;
    setOtpDigits(next);
    setOtpError(null);

    if (digit && index < 5) {
      otpInputRefs.current[index + 1]?.focus();
    }
    const joined = next.join('');
    if (joined.length === 6 && next.every((d) => d !== '')) {
      submitVerifyOtp(joined);
    }
  };

  const handleOtpKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !otpDigits[index] && index > 0) {
      otpInputRefs.current[index - 1]?.focus();
    }
  };

  const handleOtpPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (!pasted) return;
    const next = ['', '', '', '', '', ''];
    for (let i = 0; i < pasted.length; i += 1) {
      next[i] = pasted[i];
    }
    setOtpDigits(next);
    const focusIdx = Math.min(pasted.length, 5);
    otpInputRefs.current[focusIdx]?.focus();
    if (pasted.length === 6) {
      submitVerifyOtp(pasted);
    }
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setValidationError('Please upload a JPG, PNG, or WebP portrait photo.');
      e.target.value = '';
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setValidationError(
        `Photo must be under 2 MB (selected file is ${(file.size / (1024 * 1024)).toFixed(2)} MB).`
      );
      e.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const targetW = 400;
        const targetH = 500;
        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        // Cover-fit 4:5 portrait crop
        const targetRatio = targetW / targetH;
        const imgRatio = img.width / img.height;
        let sx = 0;
        let sy = 0;
        let sw = img.width;
        let sh = img.height;
        if (imgRatio > targetRatio) {
          sw = img.height * targetRatio;
          sx = (img.width - sw) / 2;
        } else {
          sh = img.width / targetRatio;
          sy = (img.height - sh) / 2;
        }
        ctx.drawImage(img, sx, sy, sw, sh, 0, 0, targetW, targetH);

        let compressed = '';
        for (const q of [0.85, 0.7, 0.6]) {
          const candidate = canvas.toDataURL('image/jpeg', q).replace(/\s+/g, '');
          if (candidate.startsWith('data:image/jpeg;base64,') && candidate.length < 200_000) {
            compressed = candidate;
            break;
          }
          compressed = candidate;
        }
        if (!compressed.startsWith('data:image/jpeg;base64,') || compressed.length >= 200_000) {
          setValidationError('Could not compress photo under 200 KB as JPEG. Please choose a smaller JPG/PNG.');
          return;
        }
        setPhotoDataUrl(compressed);
        setPhotoName(file.name);
        setValidationError(null);
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  };

  const handleStep1Submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!photoDataUrl) {
      setValidationError('Please upload your passport/profile photo for your conference I-Card.');
      return;
    }
    triggerSendOtp(false);
  };

  const handleFinalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setValidationError(null);

    if(!registrationStatus.isOpen || acceptedTerms!==paymentTerms || checkingFee)return;
    const cleanPayer = payerName.trim();
    if ((paymentMode === 'upi' || paymentMode === 'neft') && cleanPayer.length < 2) {
      setValidationError(
        'Please enter the Payer Account Holder Name or UPI ID used for this transaction (for bank statement verification).'
      );
      return;
    }

    const cleanUtr = utrNumber.trim().toUpperCase();
    if ((paymentMode === 'upi' || paymentMode === 'neft') && !/^[A-Z0-9]{12}$/.test(cleanUtr)) {
      setValidationError(
        'Please enter a valid 12-character alphanumeric UTR / Transaction Reference Number after completing payment.'
      );
      return;
    }

    if (paymentMode === 'neft' && !paymentProof) {
      setValidationError(
        'Payment / bank receipt screenshot is mandatory for NEFT / RTGS institutional transfers.'
      );
      return;
    }

    if (!termsAgreed) {
      setValidationError('Please confirm the delegate participation acknowledgment.');
      return;
    }

    setSubmitting(true);
    setStatusMessage('Locking delegate tariff & verifying email proof...');

    const newRecord: SubmittedDelegateRecord = {
      delegateId: '',
      fullName: fullName.trim(),
      email: verifiedEmail || email.trim().toLowerCase(),
      phone: phone.trim() || 'Not Provided',
      institution: institution.trim(),
      category: selectedCat.category,
      badge: selectedCat.badge,
      feeAmount: activeFee,
      presentationType:
        presentationType === 'presenting' ? 'Presenting Author (Oral / Poster)' : 'Attendee Observer',
      paymentMode:
        paymentMode === 'upi'
          ? 'UPI QR Transfer'
          : paymentMode === 'neft'
          ? 'Institutional NEFT / RTGS'
          : 'Payment at NSIT Registration Desk',
      utrNumber: paymentMode === 'desk' ? undefined : cleanUtr,
      registeredAt: new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }),
      emailVerified: true,
    };

    try {
      const res = await guardedFetch('/api/contact?resource=registrations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...newRecord,
          payerName: paymentMode === 'desk' ? undefined : cleanPayer,
          photoDataUrl,
          emailVerificationToken: verificationToken,
          verifiedEmail: verifiedEmail || email.trim().toLowerCase(),
          ...(paymentMode !== 'desk' && paymentProof
            ? {
                paymentProofName: paymentProof.name,
                paymentProofMimeType: paymentProof.mimeType,
                paymentProofData: paymentProof.dataUrl.split(',')[1] || '',
              }
            : {}),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.delegate?.delegateId) {
        if (data?.code === 'EMAIL_NOT_VERIFIED') {
          setValidationError('Email verification expired. Returning to verification step.');
          setStep(2);
        } else {
          setValidationError(data?.message || 'Registration failed. Please try again.');
        }
        setSubmitting(false);
        return;
      }
      newRecord.delegateId = data.delegate.delegateId;
      newRecord.registeredAt = data.delegate.registeredAt;
      newRecord.feeAmount = data.delegate.feeAmount;
      newRecord.badge = data.delegate.badge;
      newRecord.confirmationSent = data.confirmationSent;
    } catch {
      setValidationError('Unable to reach registration server. Please check your connection.');
      setSubmitting(false);
      return;
    }

    try {
      const stored = localStorage.getItem('etims_delegates');
      const parsed = stored ? JSON.parse(stored) : [];
      const list = Array.isArray(parsed) ? parsed : [];
      list.unshift(newRecord);
      localStorage.setItem('etims_delegates', JSON.stringify(list));
    } catch {
      // Ignore storage errors
    }

    setSubmitting(false);
    if(hasDraft)clearDraft();
    setDraftMsg('');
    setSubmittedRecord(newRecord);
  };

  const copyDelegateId = () => {
    if (submittedRecord) {
      navigator.clipboard.writeText(submittedRecord.delegateId);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const downloadPass = () => {
    if (!submittedRecord) return;

    const passContent = [
      '========================================================================',
      '          ETIMS 2027 - OFFICIAL CONFERENCE DELEGATE PASS',
      '    Netaji Subhas Institute of Technology (NSIT), Bihta, Patna, Bihar',
      '========================================================================',
      '',
      `DELEGATE PASS ID      : ${submittedRecord.delegateId}`,
      `DATE OF ISSUE         : ${submittedRecord.registeredAt} (IST)`,
      `CONFERENCE DATES      : ${CONFERENCE.dateDisplay}`,
      `VENUE LOCATION        : ${HOST_INSTITUTION.name}, ${HOST_INSTITUTION.location}`,
      '',
      '------------------------------------------------------------------------',
      'DELEGATE IDENTIFICATION:',
      '------------------------------------------------------------------------',
      `Full Name             : ${submittedRecord.fullName}`,
      `Affiliated Institute  : ${submittedRecord.institution}`,
      `Email Address         : ${submittedRecord.email} (Verified)`,
      `Contact Phone         : ${submittedRecord.phone || 'Not Provided'}`,
      `Category Tier         : ${submittedRecord.category} (${submittedRecord.badge})`,
      `Registration Tariff   : ${submittedRecord.feeAmount} (${activeTariffLabel})`,
      `Role                  : ${submittedRecord.presentationType}`,
      `Payment Verification  : ${submittedRecord.paymentMode}`,
      ...(submittedRecord.utrNumber ? [`UTR / Ref Number      : ${submittedRecord.utrNumber}`] : []),
      '',
      '------------------------------------------------------------------------',
      'OFFICIAL DELEGATE ENTITLEMENTS:',
      '------------------------------------------------------------------------',
      '1. Entry to all Keynote Lectures, Plenary Halls & Parallel Paper Sessions.',
      '2. Official Delegate Presentation Slot (if presenting author).',
      '3. Official ETIMS 2027 Conference Kit & Delegate Badge.',
      '4. Working Lunch, Mid-session Refreshments & High Tea (23–24 July 2027).',
      '5. Applicable Certificate of Paper Presentation / Participation.',
      '',
      '------------------------------------------------------------------------',
      'SECRETARIAT DESK CONTACT:',
      `Convenor : ${CONVENOR.name}, Assistant Professor, Dept. of Civil Engineering`,
      `Email    : ${CONVENOR.email}`,
      `Phone    : ${CONVENOR.phone}`,
      '========================================================================',
    ].join('\r\n');

    const blob = new Blob([passContent], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${submittedRecord.delegateId}_Pass.txt`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleReset = () => {
    setSubmittedRecord(null);
    setStep(1);
    setFullName('');
    setEmail('');
    setPhone('');
    setInstitution('');
    setPayerName('');
    setUtrNumber('');
    setPaymentProof(null);
    setTermsAgreed(false);
    setOtpDigits(['', '', '', '', '', '']);
    setVerificationToken('');
    setVerifiedEmail('');
    setDemoOtp(null);
    setOtpLocked(false);
    setOtpExpiresSec(300);
    setResendsUsed(0);
    setCooldownSec(0);
    setOtpError(null);
    setValidationError(null);
  };

  if (!isOpen) return null;

  const progressSteps = [
    { num: 1, label: 'Details' },
    { num: 2, label: 'Verify' },
    { num: 3, label: 'Payment' },
  ];

  return createPortal(
    <AnimatePresence>
      <div
        className="entry-dialog registration-dialog fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-5 overflow-y-auto overscroll-contain"
        role="dialog"
        aria-modal="true"
        aria-label="ETIMS 2027 Delegate Registration"
      >
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={handleRequestClose}
          className="fixed inset-0 bg-black/80 backdrop-blur-md cursor-pointer"
          aria-hidden="true"
        />

        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 15 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 15 }}
          transition={{ duration: 0.25 }}
          className="relative w-full max-w-2xl max-h-[90vh] overflow-y-auto overscroll-contain rounded-3xl border border-[#BF982E]/40 bg-white p-5 sm:p-8 shadow-2xl text-[#1C1917] my-auto z-10"
        >
          <button
            type="button"
            onClick={handleRequestClose}
            aria-label="Close registration modal"
            className="absolute top-4 right-4 flex h-9 w-9 items-center justify-center rounded-full bg-[#FAF8F5] text-[#57534E] hover:text-[#7B1123] border border-[#E7E0D6] transition-colors cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>

          {submittedRecord ? (
            <div className="space-y-6 text-center py-4">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 border border-emerald-300 shadow-xs">
                <CheckCircle2 className="h-8 w-8 text-emerald-600" />
              </div>

              <div>
                <span className="font-mono text-xs uppercase tracking-widest text-emerald-700 font-bold block">
                  Registration &amp; Email Verified
                </span>
                <h2 className="font-heading text-2xl sm:text-3xl font-black text-[#1C1917] mt-1">
                  ETIMS 2027 Delegate Pass Issued
                </h2>
                <p className="text-xs sm:text-sm text-[#57534E] mt-1">
                  Your seat is reserved for physical participation at NSIT Bihta on {CONFERENCE.dateDisplay}.
                </p>
                {submittedRecord.confirmationSent === false && (
                  <p role="status" className="mt-2 text-sm text-[#7B1123]">
                    We saved your registration but could not send the email. Keep your pass below. You do not need to submit again.
                  </p>
                )}
              </div>

              <div className="rounded-2xl border border-[#BF982E]/40 bg-[#FAF8F5] p-5 text-left space-y-3 shadow-xs">
                <div className="flex items-center justify-between border-b border-[#E7E0D6] pb-3">
                  <div>
                    <span className="text-[11px] font-mono text-[#78716C] block">DELEGATE PASS ID</span>
                    <span className="font-mono text-lg font-black text-[#7B1123]">
                      {submittedRecord.delegateId}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={copyDelegateId}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#E7E0D6] bg-white hover:border-[#7B1123] px-3 py-1.5 text-xs font-mono font-bold text-[#1C1917] transition-all cursor-pointer"
                  >
                    {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                    <span>{copied ? 'Copied' : 'Copy ID'}</span>
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div>
                    <span className="text-[#78716C] block">Delegate</span>
                    <span className="font-semibold text-[#1C1917]">{submittedRecord.fullName}</span>
                  </div>
                  <div>
                    <span className="text-[#78716C] block">Category &amp; Fee</span>
                    <span className="font-bold text-[#7B1123]">
                      {submittedRecord.badge} ({submittedRecord.feeAmount})
                    </span>
                  </div>
                  <div>
                    <span className="text-[#78716C] block">Institution</span>
                    <span className="text-[#1C1917] font-medium">{submittedRecord.institution}</span>
                  </div>
                  <div>
                    <span className="text-[#78716C] block">Payment Mode</span>
                    <span className="text-[#1C1917] font-medium">{submittedRecord.paymentMode}</span>
                  </div>
                  {submittedRecord.utrNumber && (
                    <div className="col-span-2">
                      <span className="text-[#78716C] block">UTR / Reference Number</span>
                      <span className="font-mono font-bold text-emerald-700">{submittedRecord.utrNumber}</span>
                    </div>
                  )}
                </div>
              </div>

              <div className="flex flex-col sm:flex-row flex-wrap items-center justify-center gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => printDelegatePass(submittedRecord)}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-[#7B1123] hover:bg-[#5C1324] px-5 py-3 text-xs font-bold text-white shadow-md transition-all cursor-pointer"
                >
                  <Printer className="h-4 w-4 text-[#F3D993]" />
                  <span>Print / Save PDF Pass</span>
                </button>

                <button
                  type="button"
                  onClick={() => printFeeReceipt(submittedRecord)}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl border border-[#BF982E]/50 bg-[#FAF8F5] hover:bg-[#BF982E]/15 px-4 py-3 text-xs font-bold text-[#7B1123] shadow-xs transition-all cursor-pointer"
                >
                  <Printer className="h-4 w-4 text-[#8C6D1F]" />
                  <span>Print Acknowledgement</span>
                </button>

                <button
                  type="button"
                  onClick={downloadPass}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl border border-[#7B1123]/30 bg-white hover:bg-[#FAF8F5] px-4 py-3 text-xs font-bold text-[#7B1123] shadow-xs transition-all cursor-pointer"
                >
                  <Download className="h-4 w-4" />
                  <span>Pass (.txt)</span>
                </button>

                <button
                  type="button"
                  onClick={handleReset}
                  className="w-full sm:w-auto inline-flex items-center justify-center rounded-xl border border-[#E7E0D6] bg-white hover:bg-[#FAF8F5] px-4 py-3 text-xs font-bold text-[#57534E] transition-all cursor-pointer"
                >
                  Register Another
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              {/* Header + Progress Indicator */}
              <div>
                <div className="inline-flex items-center gap-1.5 rounded-full bg-[#7B1123]/10 border border-[#7B1123]/25 px-3 py-1 font-mono text-[10px] font-bold text-[#7B1123] mb-2">
                  <CreditCard className="h-3.5 w-3.5" />
                  <span>ETIMS 2027 DELEGATE REGISTRATION DESK</span>
                </div>
                <h2 id="registration-heading" tabIndex={-1} className="font-heading text-xl sm:text-2xl font-black text-[#1C1917]">
                  Register for ETIMS 2027
                </h2>

                <div className="mt-4 flex items-center gap-2" aria-label="Registration progress">
                  {progressSteps.map((ps, idx) => {
                    const completed = step > ps.num;
                    const active = step === ps.num;
                    return (
                      <div key={ps.num} className="flex items-center gap-2 flex-1 min-w-0">
                        <div
                          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-mono font-bold border whitespace-nowrap ${
                            completed
                              ? 'bg-emerald-50 border-emerald-300 text-emerald-700'
                              : active
                              ? 'bg-[#7B1123] border-[#7B1123] text-white'
                              : 'bg-[#FAF8F5] border-[#E7E0D6] text-[#78716C]'
                          }`}
                        >
                          {completed ? <CheckCircle2 className="h-3.5 w-3.5" /> : <span>{ps.num}.</span>}
                          <span>{ps.label}</span>
                        </div>
                        {idx < progressSteps.length - 1 && (
                          <div className={`h-0.5 flex-1 ${completed ? 'bg-emerald-400' : 'bg-[#E7E0D6]'}`} />
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {validationError && (
                <div
                  role="alert"
                  aria-live="polite"
                  className="flex items-center gap-2 rounded-xl bg-red-50 border border-red-200 p-3 text-xs text-red-700"
                >
                  <AlertCircle className="h-4 w-4 shrink-0 text-red-600" />
                  <span>
                    {validationError}
                    {step === 1 && cooldownSec > 0 ? ` (${cooldownSec}s)` : ''}
                  </span>
                </div>
              )}

              {/* STEP 1: DETAILS */}
              {step === 1 && (
                <form onSubmit={handleStep1Submit} className="space-y-4">
                  <div className="draft-actions">
                    <details><summary>Drafts stay in this tab</summary>
                    <p>Only contact details, category and role are saved. Avoid shared devices. Files, OTPs and payment information are excluded.</p></details>
                    <button type="button" onClick={saveDraft}>Save draft</button>
                    {hasDraft && <>
                      <button type="button" onClick={resumeDraft}>Resume draft</button>
                      <button type="button" onClick={clearDraft}>Delete draft</button>
                    </>}
                    {draftMsg && <p role="status">{draftMsg}</p>}
                  </div>
                  <div>
                    <label className="block text-xs font-mono uppercase text-[#78716C] mb-2 font-bold">
                      1. Registration category
                    </label>
                    <div className="mobile-category sm:hidden">
                      <select aria-label="Registration category" value={selectedCategoryIdx} onChange={e=>setSelectedCategoryIdx(Number(e.target.value))}>
                        {REGISTRATION_CATEGORIES.map((cat,i)=>
                          <option key={cat.category} value={i}>{cat.badge}</option>)}
                      </select>
                      <div aria-live="polite"><span>{selectedCat.category}</span><strong>{activeFee}</strong></div>
                    </div>
                    <div className="hidden sm:grid sm:grid-cols-2 gap-2">
                      {REGISTRATION_CATEGORIES.map((cat, idx) => {
                        const isSelected = idx === selectedCategoryIdx;
                        return (
                          <button
                            key={idx}
                            type="button"
                            aria-pressed={isSelected} onClick={() => setSelectedCategoryIdx(idx)}
                            className={`flex items-center justify-between p-3 rounded-xl border text-left transition-all cursor-pointer ${
                              isSelected
                                ? 'border-[#7B1123] bg-[#7B1123]/5 ring-1 ring-[#7B1123]'
                                : 'border-[#E7E0D6] bg-white hover:border-[#7B1123]/40'
                            }`}
                          >
                            <div className="min-w-0 pr-2">
                              <span className="font-heading text-xs font-bold text-[#1C1917] block truncate">
                                {cat.category}
                              </span>
                              <span className="text-[10px] font-mono text-[#57534E]">{cat.badge}</span>
                            </div>
                            <span className="font-heading font-black text-xs text-[#7B1123] shrink-0">
                              {isEarlyFeeActive ? cat.earlyFormatted : cat.regularFormatted}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="space-y-3 pt-2 border-t border-[#E7E0D6]">
                    <label className="block text-xs font-mono uppercase text-[#78716C] font-bold">
                      2. Delegate Information:
                    </label>

                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <label className="block text-[11px] font-mono text-[#78716C] mb-1">
                          Full Name <span className="text-[#7B1123]">*</span>
                        </label>
                        <input
                          ref={nameInputRef}
                          type="text"
                          required
                          aria-label="Full name" autoComplete="name" value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          placeholder="e.g. Dr. Priya Sharma"
                          className="w-full rounded-xl border border-[#E7E0D6] bg-[#FAF8F5] px-3.5 py-2 text-xs text-[#1C1917] placeholder:text-[#A8A29E] focus:border-[#7B1123] focus:bg-white focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-mono text-[#78716C] mb-1">
                          Email Address <span className="text-[#7B1123]">*</span>
                        </label>
                        <input
                          type="email"
                          required
                          aria-label="Email address" autoComplete="email" value={email}
                          onChange={(e) => {
                            setEmail(e.target.value);
                            if (cooldownSec > 0) setCooldownSec(0);
                            if (validationError) setValidationError(null);
                          }}
                          placeholder="e.g. priya.sharma@college.edu.in"
                          className="w-full rounded-xl border border-[#E7E0D6] bg-[#FAF8F5] px-3.5 py-2 text-xs text-[#1C1917] placeholder:text-[#A8A29E] focus:border-[#7B1123] focus:bg-white focus:outline-none"
                        />
                      </div>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <label className="block text-[11px] font-mono text-[#78716C] mb-1">
                          Phone Number <span className="text-[#7B1123]">*</span>
                        </label>
                        <input
                          type="tel"
                          inputMode="numeric"
                          pattern="[0-9]{10}"
                          maxLength={10}
                          required
                          aria-label="Phone" autoComplete="tel" value={phone}
                          onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                          placeholder="9876543210"
                          className="w-full rounded-xl border border-[#E7E0D6] bg-[#FAF8F5] px-3.5 py-2 font-mono text-xs text-[#1C1917] placeholder:font-sans placeholder:text-[#A8A29E] focus:border-[#7B1123] focus:bg-white focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-mono text-[#78716C] mb-1">
                          Affiliated Institution / University <span className="text-[#7B1123]">*</span>
                        </label>
                        <input
                          type="text"
                          required
                          aria-label="Institution" autoComplete="organization" value={institution}
                          onChange={(e) => setInstitution(e.target.value)}
                          placeholder="e.g. IIT Patna / NIT / NSIT"
                          className="w-full rounded-xl border border-[#E7E0D6] bg-[#FAF8F5] px-3.5 py-2 text-xs text-[#1C1917] placeholder:text-[#A8A29E] focus:border-[#7B1123] focus:bg-white focus:outline-none"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-mono uppercase text-[#78716C] mb-1 font-bold">
                        Participation Mode:
                      </label>
                      <select
                        aria-label="Participation mode"
                        disabled={attendeeOnly}
                        value={presentationType}
                        onChange={(e) => setPresentationType(e.target.value as 'presenting' | 'attendee')}
                        className="w-full rounded-xl border border-[#E7E0D6] bg-[#FAF8F5] px-3 py-2 text-xs text-[#1C1917] focus:border-[#7B1123] focus:bg-white focus:outline-none"
                      >
                        <option value="presenting">Presenting author</option>
                        <option value="attendee">Attendee / co-author</option>
                      </select>
                      <p className="mt-1 text-xs text-stone-600">{attendeeOnly?'This category is for non-presenting delegates. Choose another category to present.':presentationType==='presenting'?'Oral or poster presentation.':'Attending without presenting.'}</p>
                    </div>

                    <div>
                      <label className="block text-[11px] font-mono uppercase text-[#78716C] mb-1 font-bold">
                        Delegate Photo for Official I-Card <span className="text-[#7B1123]">*</span>
                      </label>
                      <div
                        className={`flex items-center gap-3 rounded-xl border p-2.5 transition-colors ${
                          photoDataUrl
                            ? 'border-emerald-300 bg-emerald-50/50'
                            : 'border-dashed border-[#BF982E]/70 bg-[#FAF8F5]'
                        }`}
                      >
                        <div className="h-12 w-12 shrink-0 rounded-xl border border-[#BF982E] bg-white overflow-hidden flex items-center justify-center">
                          {photoDataUrl ? (
                            <img src={photoDataUrl} alt="Delegate preview" className="h-full w-full object-cover" />
                          ) : (
                            <span className="text-[10px] font-mono text-[#78716C]">Photo</span>
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <input
                            type="file"
                            accept="image/jpeg,image/png,image/webp"
                            onChange={handlePhotoUpload}
                            className="block w-full text-[11px] text-[#57534E] file:mr-2.5 file:rounded-lg file:border-0 file:bg-[#7B1123] file:px-3 file:py-1.5 file:text-[11px] file:font-bold file:text-white hover:file:bg-[#5C1324] cursor-pointer"
                          />
                          {photoDataUrl ? (
                            <p className="mt-1 text-[10px] font-mono font-bold text-emerald-700 truncate">
                              ✓ Ready for I-Card ({Math.max(1, Math.round((photoDataUrl.length * 0.75) / 1024))} KB) &bull; {photoName}
                            </p>
                          ) : (
                            <p className="mt-1 text-[10px] text-[#78716C] truncate">
                              Clear passport-style JPG/PNG/WebP &bull; Max 2 MB (auto-cropped for I-Card)
                            </p>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={otpSending || cooldownSec > 0}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#7B1123] hover:bg-[#5C1324] px-6 py-3.5 text-sm font-bold text-white shadow-md transition-all cursor-pointer disabled:opacity-70"
                  >
                    {otpSending ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>Sending Verification Code...</span>
                      </>
                    ) : (
                      <>
                        <Mail className="h-4 w-4 text-[#F3D993]" />
                        <span>Send Verification Code</span>
                      </>
                    )}
                  </button>
                </form>
              )}

              {/* STEP 2: VERIFY EMAIL OTP */}
              {step === 2 && (
                <div className="space-y-5 py-2">
                  <div className="rounded-2xl border border-[#E7E0D6] bg-[#FAF8F5] p-5 text-center space-y-2">
                    <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-[#7B1123]/10 text-[#7B1123] border border-[#7B1123]/25">
                      <Mail className="h-5 w-5" />
                    </div>
                    <p className="text-sm font-bold text-[#1C1917]">
                      We sent a 6-digit code to{' '}
                      <span className="text-[#7B1123] break-all">{email.trim().toLowerCase()}</span>
                    </p>
                    <p
                      aria-live="polite"
                      className={`inline-flex items-center gap-1.5 text-xs font-mono font-bold ${
                        otpExpiresSec === 0
                          ? 'text-red-600'
                          : otpExpiresSec < 60
                          ? 'text-amber-600'
                          : 'text-[#57534E]'
                      }`}
                    >
                      <Clock className="h-3.5 w-3.5" />
                      <span>
                        {otpExpiresSec > 0
                          ? `Expires in ${formatMmSs(otpExpiresSec)}`
                          : 'Code expired — request a new one'}
                      </span>
                    </p>
                  </div>

                  {demoOtp && (
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 rounded-xl border border-[#BF982E]/50 bg-[#BF982E]/10 px-4 py-3 text-xs">
                      <div className="space-y-0.5">
                        <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#7B1123]">
                          Demo Simulation Active
                        </p>
                        <p className="text-[#44403C]">
                          Simulated OTP code:{' '}
                          <span className="font-mono text-sm font-black tracking-widest text-[#1C1917]">
                            {demoOtp}
                          </span>
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={otpVerifying || otpLocked || otpExpiresSec === 0}
                        onClick={() => {
                          const chars = demoOtp.slice(0, 6).split('');
                          if (chars.length === 6) {
                            setOtpDigits(chars);
                            setOtpError(null);
                            void submitVerifyOtp(demoOtp);
                          }
                        }}
                        className="shrink-0 rounded-lg bg-[#7B1123] hover:bg-[#5C1324] px-3 py-1.5 font-mono text-[11px] font-bold text-white transition-colors cursor-pointer disabled:opacity-50"
                      >
                        Auto-fill & Verify
                      </button>
                    </div>
                  )}

                  {otpError && (
                    <div
                      role="alert"
                      aria-live="polite"
                      className="flex items-center gap-2 rounded-xl bg-red-50 border border-red-200 p-3 text-xs text-red-700"
                    >
                      <AlertCircle className="h-4 w-4 shrink-0 text-red-600" />
                      <span>{otpError}</span>
                    </div>
                  )}

                  <motion.div
                    animate={otpShake ? { x: [-6, 6, -4, 4, 0] } : { x: 0 }}
                    transition={{ duration: 0.35 }}
                    className="flex items-center justify-center gap-1.5 sm:gap-3"
                  >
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
                        disabled={otpLocked || otpVerifying || otpExpiresSec === 0}
                        value={digit}
                        onChange={(e) => handleOtpDigitChange(idx, e.target.value)}
                        onKeyDown={(e) => handleOtpKeyDown(idx, e)}
                        onPaste={handleOtpPaste}
                        aria-label={`Verification digit ${idx + 1} of 6`}
                        className="h-11 w-10 sm:h-13 sm:w-12 rounded-xl border-2 border-[#E7E0D6] bg-[#FAF8F5] text-center font-mono text-lg sm:text-xl font-black text-[#1C1917] focus:border-[#7B1123] focus:bg-white focus:outline-none disabled:opacity-50"
                      />
                    ))}
                  </motion.div>

                  {otpVerifying && (
                    <div className="flex items-center justify-center gap-2 text-xs font-mono text-[#7B1123]">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Verifying code...</span>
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
                      <span>Change email address</span>
                    </button>

                    <button
                      type="button"
                      disabled={cooldownSec > 0 || resendsUsed >= 3 || otpSending}
                      onClick={() => triggerSendOtp(true)}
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
              )}

              {/* STEP 3: PAYMENT & CONFIRMATION */}
              {step === 3 && (!registrationStatus.isOpen || checkingFee || acceptedTerms!==paymentTerms ? (
                <div role="status" className="space-y-3 rounded-xl bg-amber-50 p-5 text-sm">
                  {checkingFee ? 'Checking the current fee…' : !registrationStatus.isOpen ?
                    'Registration is '+registrationStatus.label.toLowerCase()+'. Please do not pay.' :
                    acceptedTerms ? 'Payment details changed. The current fee is '+activeFee+'. If you already paid, contact the Secretariat before paying again.' :
                    'We could not confirm the fee. Please check your connection before paying.'}
                  {!checkingFee&&<button type="button" className="block bg-[#7B1123] text-white px-4 py-2 rounded-lg" onClick={checkPayment}>Recheck payment details</button>}
                </div>
              ) : (
                <form onSubmit={handleFinalSubmit} className="space-y-4">
                  <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-800">
                    <span className="inline-flex items-center gap-1.5 font-semibold truncate">
                      <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600" />
                      <span>Verified Email: {verifiedEmail || email}</span>
                    </span>
                    <span className="font-mono font-bold text-[#7B1123] shrink-0">
                      {activeFee}
                    </span>
                  </div>

                  <div>
                    <label className="block text-[11px] font-mono uppercase text-[#78716C] mb-1 font-bold">
                      Payment Mode:
                    </label>
                    <select
                      value={paymentMode}
                      onChange={(e) => setPaymentMode(e.target.value as 'upi' | 'neft' | 'desk')}
                      className="w-full rounded-xl border border-[#E7E0D6] bg-[#FAF8F5] px-3 py-2 text-xs text-[#1C1917] focus:border-[#7B1123] focus:bg-white focus:outline-none"
                    >
                      <option value="upi">UPI QR Scan &amp; 12-Digit UTR</option>
                      <option value="neft">NEFT / RTGS Institutional Transfer</option>
                      <option value="desk">Pay at NSIT Bihta Registration Desk</option>
                    </select>
                  </div>

                  {(paymentMode === 'upi' || paymentMode === 'neft') && (
                    <div className="rounded-2xl border border-[#BF982E]/45 bg-[#FAF8F5] p-4 space-y-3">
                      {paymentMode === 'upi' ? (
                        <div className="flex flex-col sm:flex-row items-center gap-4">
                          <div className="shrink-0 rounded-xl border border-[#BF982E]/50 bg-white p-2 shadow-xs text-center">
                            <svg
                              viewBox={`0 0 ${upiQr.size} ${upiQr.size}`}
                              className="h-24 w-24"
                              shapeRendering="crispEdges"
                              role="img"
                              aria-label="ETIMS 2027 UPI Payment QR Code"
                            >
                              <rect width={upiQr.size} height={upiQr.size} fill="#FFFFFF" rx="1.5" />
                              {upiQr.rects.map((pt, i) => (
                                <rect key={i} x={pt.x} y={pt.y} width="1" height="1" fill="#1C1917" />
                              ))}
                            </svg>
                            <span className="mt-1 block font-mono text-[9px] font-bold text-[#7B1123]">
                              PAY {activeFee}
                            </span>
                          </div>

                          <div className="flex-1 min-w-0 space-y-2 text-xs">
                            <div className="flex items-center justify-between gap-2">
                              <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase text-[#7B1123]">
                                <QrCode className="h-3.5 w-3.5" />
                                <span>Instant UPI Payment (NSIT Finance)</span>
                              </span>
                              <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 font-mono text-[9px] font-bold text-emerald-700">
                                UPI QR
                              </span>
                            </div>
                            <p className="text-[11px] text-[#57534E] leading-relaxed">
                              Scan with GPay, PhonePe, Paytm, or BHIM for{' '}
                              <strong className="text-[#1C1917]">{activeFee}</strong>, then enter
                              your 12-digit UTR below.
                            </p>
                            <div className="flex items-center justify-between gap-2 rounded-lg border border-[#E7E0D6] bg-white px-2.5 py-1.5">
                              <span className="font-mono text-[11px] font-bold text-[#1C1917] truncate">
                                {ETIMS_UPI_ID}
                              </span>
                              <button
                                type="button"
                                onClick={handleCopyUpi}
                                className="inline-flex items-center gap-1 font-mono text-[10px] font-bold text-[#7B1123] hover:underline shrink-0 cursor-pointer"
                              >
                                {copiedUpi ? (
                                  <>
                                    <Check className="h-3 w-3 text-emerald-600" />
                                    <span className="text-emerald-600">Copied</span>
                                  </>
                                ) : (
                                  <>
                                    <Copy className="h-3 w-3" />
                                    <span>Copy UPI</span>
                                  </>
                                )}
                              </button>
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div className="space-y-2 text-xs">
                          <div className="flex items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase text-[#7B1123]">
                              <Landmark className="h-3.5 w-3.5" />
                              <span>NSIT Institutional NEFT / RTGS Details</span>
                            </span>
                            <span className="font-mono text-[11px] font-black text-[#7B1123]">
                              {activeFee}
                            </span>
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 rounded-xl border border-[#E7E0D6] bg-white p-2.5 text-[11px]">
                            <div>
                              <span className="text-[#78716C] block text-[10px] font-mono">ACCOUNT NAME</span>
                              <span className="font-bold text-[#1C1917]">{paymentInfo.bankAccountName}</span>
                            </div>
                            <div>
                              <span className="text-[#78716C] block text-[10px] font-mono">BANK &amp; BRANCH</span>
                              <span className="font-bold text-[#1C1917]">{paymentInfo.bankBranch}</span>
                            </div>
                            <div>
                              <span className="text-[#78716C] block text-[10px] font-mono">IFSC CODE</span>
                              <span className="font-mono font-bold text-[#7B1123]">{paymentInfo.bankIfsc}</span>
                            </div>
                            <div>
                              <span className="text-[#78716C] block text-[10px] font-mono">ACCOUNT TYPE</span>
                              <span className="font-bold text-[#1C1917]">Current (Conference Desk)</span>
                            </div>
                          </div>
                        </div>
                      )}

                      <div className="pt-2 border-t border-[#E7E0D6]">
                        <label className="block text-[11px] font-mono font-bold text-[#1C1917] mb-1">
                          Payer Account Name / UPI ID <span className="text-[#7B1123]">*</span>
                        </label>
                        <input
                          type="text"
                          required
                          maxLength={120}
                          value={payerName}
                          onChange={(e) => setPayerName(e.target.value)}
                          placeholder={
                            paymentMode === 'upi'
                              ? 'e.g. Rahul Kumar or rahul@okaxis'
                              : 'Account holder name on bank transfer'
                          }
                          className="w-full rounded-xl border border-[#E7E0D6] bg-white px-3.5 py-2 text-xs font-medium text-[#1C1917] placeholder:text-[#A8A29E] focus:border-[#7B1123] focus:outline-none"
                        />
                        <p className="mt-1 text-[10px] text-[#78716C]">
                          Used by NSIT Finance to match your UTR against the bank statement.
                        </p>
                      </div>

                      <div className="pt-2 border-t border-[#E7E0D6]">
                        <div className="flex items-center justify-between mb-1">
                          <label className="block text-[11px] font-mono font-bold text-[#1C1917]">
                            12-Character UTR / Transaction Reference <span className="text-[#7B1123]">*</span>
                          </label>
                          <span
                            className={`inline-flex items-center gap-1 font-mono text-[10px] font-bold ${
                              /^[A-Z0-9]{12}$/.test(utrNumber.trim().toUpperCase())
                                ? 'text-emerald-700'
                                : 'text-[#78716C]'
                            }`}
                          >
                            {/^[A-Z0-9]{12}$/.test(utrNumber.trim().toUpperCase()) && (
                              <ShieldCheck className="h-3 w-3 text-emerald-600" />
                            )}
                            <span>{utrNumber.trim().length}/12</span>
                          </span>
                        </div>
                        <input
                          ref={utrInputRef}
                          type="text"
                          required
                          minLength={12}
                          maxLength={12}
                          value={utrNumber}
                          onChange={(e) =>
                            setUtrNumber(e.target.value.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 12))
                          }
                          placeholder={paymentMode === 'upi' ? 'e.g. 432819045612' : 'e.g. SBIN26327891'}
                          className="w-full rounded-xl border border-[#E7E0D6] bg-white px-3.5 py-2 font-mono text-xs font-bold tracking-wider text-[#1C1917] placeholder:font-normal placeholder:tracking-normal placeholder:text-[#A8A29E] focus:border-[#7B1123] focus:outline-none"
                        />
                      </div>

                      <div className="pt-2 border-t border-[#E7E0D6] space-y-2">
                        <div className="flex items-center justify-between">
                          <label className="block text-[11px] font-mono font-bold text-[#1C1917]">
                            {paymentMode === 'neft' ? (
                              <>
                                Payment / Bank Receipt Screenshot <span className="text-[#7B1123]">*</span>
                              </>
                            ) : (
                              'Payment / SMS Screenshot (Optional, Recommended)'
                            )}
                          </label>
                          <span className="text-[10px] font-mono text-[#78716C]">
                            JPG, PNG, WebP or PDF &bull; Max 2 MB
                          </span>
                        </div>
                        {!paymentProof ? (
                          <label className="flex items-center justify-center gap-2 rounded-xl border border-dashed border-[#BF982E]/60 bg-white hover:border-[#7B1123] px-3.5 py-2.5 text-xs font-semibold text-[#57534E] cursor-pointer transition-colors">
                            <Upload className="h-3.5 w-3.5 text-[#7B1123]" />
                            <span>Attach UPI / Bank SMS Screenshot</span>
                            <input
                              type="file"
                              accept="image/png,image/jpeg,image/webp,application/pdf"
                              className="hidden"
                              onChange={(e) => {
                                handlePaymentProofChange(e.target.files?.[0]);
                                e.target.value = '';
                              }}
                            />
                          </label>
                        ) : (
                          <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-xs">
                            <div className="flex items-center gap-2.5 min-w-0">
                              {paymentProof.mimeType.startsWith('image/') && (
                                <img
                                  src={paymentProof.dataUrl}
                                  alt="Payment proof preview"
                                  className="h-9 w-9 rounded-lg object-cover border border-emerald-200 shrink-0"
                                />
                              )}
                              <div className="min-w-0">
                                <span className="font-bold text-emerald-950 block truncate">
                                  {paymentProof.name}
                                </span>
                                <span className="text-[10px] font-mono text-emerald-700">
                                  Attached for Finance Desk verification
                                </span>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => setPaymentProof(null)}
                              className="rounded-lg p-1 text-emerald-800 hover:bg-emerald-100 cursor-pointer shrink-0"
                              aria-label="Remove payment screenshot"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  <label className="flex items-start gap-2.5 text-xs text-[#57534E] cursor-pointer pt-1">
                    <input
                      type="checkbox"
                      checked={termsAgreed}
                      onChange={(e) => setTermsAgreed(e.target.checked)}
                      className="mt-0.5 rounded border-[#E7E0D6] text-[#7B1123] focus:ring-[#7B1123]"
                    />
                    <span>
                      I confirm my registration for ETIMS 2027 in physical mode and acknowledge that delegate
                      entitlements include conference sessions, kit, and working lunch.
                    </span>
                  </label>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#7B1123] hover:bg-[#5C1324] px-6 py-3.5 text-sm font-bold text-white shadow-md transition-all cursor-pointer disabled:opacity-70"
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>{statusMessage}</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="h-4 w-4 text-[#F3D993]" />
                        <span>Confirm &amp; Generate Delegate Pass ({activeFee})</span>
                      </>
                    )}
                  </button>
                </form>
              ))}
            </div>
          )}
        </motion.div>
      </div>
    </AnimatePresence>,
    document.body
  );
}
