import { useState, useEffect, useCallback } from 'react';
import { CreditCard, CheckCircle2, ArrowRight, Calendar, Sparkles, QrCode, Printer, BellRing, Clock, AlertTriangle, Search, Loader2, ShieldCheck, Receipt } from 'lucide-react';
import Container from '../components/common/Container';
import DelegateRegistrationModal from '../components/modals/DelegateRegistrationModal';
import ParticipationJourneyStepper from '../components/ui/ParticipationJourneyStepper';
import { CONVENOR } from '../utils/constants';
import { useSiteConfig } from '../context/SiteConfigContext';
import { printDelegatePass, printFeeReceipt } from '../utils/printPass';
import { guardedFetch } from '../utils/apiGuard';

interface SavedDelegatePass {
  rejectionReason?:string;
  paymentVersion?:number;
  correctionRequested?:boolean;
  proofChanged?:boolean;
  delegateId: string;
  fullName: string;
  email?: string;
  phone?: string;
  institution?: string;
  category: string;
  badge?: string;
  feeAmount?: string;
  presentationType?: string;
  paymentMode?: string;
  utrNumber?: string;
  utrVerified?: boolean;
  utrVerifiedAt?: string;
  registeredAt: string;
}

function ProofCorrection({pass,token,onSaved}:{pass:SavedDelegatePass;token:string;onSaved:(utr:string)=>void}){
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  return <form className="mt-3 grid gap-2 rounded-xl bg-amber-50 p-3 text-xs" onSubmit={async e=>{
    e.preventDefault();
    const form=new FormData(e.currentTarget);
    const proof=form.get('proof') as File;
    if(!proof.size||proof.size>2097152){setError('Choose a file up to 2 MB.');return}
    const utrNumber=String(form.get('utr')).trim().toUpperCase();
    setBusy(true);setError('');
    try{
      const fileData=await new Promise<string>((resolve,reject)=>{
        const reader=new FileReader();reader.onload=()=>resolve(String(reader.result).split(',')[1]);reader.onerror=reject;reader.readAsDataURL(proof);
      });
      const res=await guardedFetch('/api/contact?resource=delegate-prefill',{method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({action:'resubmit_proof',token,delegateId:pass.delegateId,paymentVersion:pass.paymentVersion,
          payerName:form.get('payer'),utrNumber,fileData,fileName:proof.name,fileMimeType:proof.type})});
      const result=await res.json();
      if(!result.success) setError(result.message||'Try again.');else onSaved(utrNumber);
    }catch{setError('Upload could not be confirmed. Please retry.')}finally{setBusy(false)}
  }}>
    <strong>Finance requested a correction</strong><p>{pass.rejectionReason}</p>
    <p>Upload the corrected proof for your existing payment. Do not pay again.</p>
    <label>Payer name or UPI ID<input className="block w-full bg-white p-2" name="payer" required minLength={2} maxLength={120}/></label>
    <label>12-character UTR<input className="block w-full bg-white p-2" name="utr" required defaultValue={pass.utrNumber} pattern="[a-zA-Z0-9]{12}"/></label>
    <label>Payment proof (image or PDF up to 2 MB)<input type="file" name="proof" required className="block max-w-full py-2" accept="application/pdf,image/jpeg,image/png,image/webp"/></label>
    <button disabled={busy} className="rounded-lg bg-[#7B1123] p-2 text-white">{busy?'Uploading…':'Resubmit payment proof'}</button>
    {error&&<p role="alert">{error}</p>}
  </form>
}


const INCLUSIONS = [
  'Access to all Keynote Lectures & Parallel Technical Sessions',
  'Presentation Slot for Accepted Papers (Oral / Poster)',
  'Official ETIMS 2027 Conference Delegate Materials & Welcome Kit',
  'Mid-session Refreshments, High Tea & Working Lunch during both conference days',
  'Applicable Certificate of Paper Presentation / Participation',
  'Interaction with Industry Delegates, Academic Chairs & Panelists',
];

export default function RegistrationPage() {
  const {
    categories: REGISTRATION_CATEGORIES,
    terms: REGISTRATION_TERMS,
    registrationStatus,
    isEarlyFeeActive,
  } = useSiteConfig();
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<string>('Faculty');
  const [recentPasses, setRecentPasses] = useState<SavedDelegatePass[]>([]);

  const [lookupMode, setLookupMode] = useState<'id' | 'email'>('id');
  const [lookupId, setLookupId] = useState('');
  const [lookupEmail, setLookupEmail] = useState('');
  const [lookupOtp, setLookupOtp] = useState('');
  const [lookupMaskedEmail, setLookupMaskedEmail] = useState('');
  const [lookupStep, setLookupStep] = useState<'idle' | 'otp_sent' | 'verified'>('idle');
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState('');
  const [lookupToken,setLookupToken]=useState('');
  const [lookupResults, setLookupResults] = useState<SavedDelegatePass[]>([]);

  const handleSendLookupOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedId = lookupId.trim().toUpperCase();
    const cleanedEmail = lookupEmail.trim().toLowerCase();
    if (lookupMode === 'id' && !/^ETIMS27-[A-Z0-9]+-[0-9]{4}$/.test(cleanedId)) {
      setLookupError('Enter a valid Delegate Pass ID (e.g., ETIMS27-FAC-1234).');
      return;
    }
    if (lookupMode === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanedEmail)) {
      setLookupError('Enter a valid registered email address.');
      return;
    }
    setLookupLoading(true);
    setLookupError('');
    try {
      const res = await guardedFetch('/api/contact?resource=delegate-prefill', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'send_otp',
          ...(lookupMode === 'id' ? { delegateId: cleanedId } : { email: cleanedEmail }),
          purpose: 'lookup',
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        setLookupError(
          data.message || (lookupMode === 'id' ? 'Delegate Pass ID not found.' : 'Email not found.')
        );
        return;
      }
      setLookupMaskedEmail(data.maskedEmail || 'your registered email');
      setLookupStep('otp_sent');
      if (data.demoMode && data.demoOtp) {
        setLookupOtp(String(data.demoOtp));
      }
    } catch {
      setLookupError('Unable to reach verification service. Please try again.');
    } finally {
      setLookupLoading(false);
    }
  };

  const handleVerifyLookupOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedId = lookupId.trim().toUpperCase();
    const cleanedEmail = lookupEmail.trim().toLowerCase();
    if (!/^\d{6}$/.test(lookupOtp.trim())) {
      setLookupError('Enter the 6-digit OTP sent to your registered email.');
      return;
    }
    setLookupLoading(true);
    setLookupError('');
    try {
      const res = await guardedFetch('/api/contact?resource=delegate-prefill', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'verify_otp',
          ...(lookupMode === 'id' ? { delegateId: cleanedId } : { email: cleanedEmail }),
          otp: lookupOtp.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success || !data.delegate) {
        setLookupError(data.message || 'Invalid or expired OTP.');
        return;
      }
      const list: SavedDelegatePass[] =
        Array.isArray(data.delegates) && data.delegates.length > 0
          ? data.delegates
          : [data.delegate];
      // Refresh locally saved references only after the pass owner verifies their email.
      try {
        const stored = JSON.parse(localStorage.getItem('etims_delegates') || '[]') as SavedDelegatePass[];
        const next = stored.map(pass => {
          const fresh = list.find(item=>item.delegateId===pass.delegateId);
          return fresh ? {...pass, ...fresh, correctionRequested:Boolean(fresh.rejectionReason)} : pass;
        });
        localStorage.setItem('etims_delegates',JSON.stringify(next));
        setRecentPasses(next);
      } catch { /* Lookup still works when browser storage is disabled. */ }
      setLookupToken(data.verificationToken);
      setLookupResults(list);
      setLookupStep('verified');
    } catch {
      setLookupError('Verification failed. Please try again.');
    } finally {
      setLookupLoading(false);
    }
  };

  const loadSavedPasses = useCallback(() => {
    try {
      const stored = localStorage.getItem('etims_delegates');
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) {
          setRecentPasses(parsed);
        }
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  useEffect(() => {
    loadSavedPasses();
    const onUpdate = () => loadSavedPasses();
    window.addEventListener('storage', onUpdate);
    window.addEventListener('etims-delegates-updated', onUpdate);

    // Check cloud verification status for any locally saved passes
    try {
      const stored = localStorage.getItem('etims_delegates');
      const parsed = stored ? JSON.parse(stored) : [];
      if (Array.isArray(parsed) && parsed.length > 0) {
        Promise.all(
          parsed.slice(0, 5).map(async (p: SavedDelegatePass) => {
            try {
              const res = await guardedFetch(`/api/contact?resource=registrations&delegateId=${encodeURIComponent(p.delegateId)}`);
              if (!res.ok) return p;
              const data = await res.json();
              if (data?.cloudSynced && data.delegate) {
                return {
                  ...p,
                  utrNumber:data.delegate.proofChanged && !p.proofChanged ? undefined : p.utrNumber,
                  correctionRequested:data.delegate.correctionRequested,
                  utrVerified: data.delegate.utrVerified,
                  utrVerifiedAt: data.delegate.utrVerifiedAt,
                };
              }
            } catch {
              // Ignore network errors
            }
            return p;
          })
        ).then((synced) => {
          if(localStorage.getItem('etims_delegates')!==stored)return;
          localStorage.setItem('etims_delegates', JSON.stringify([...synced, ...parsed.slice(5)]));
          setRecentPasses([...synced, ...parsed.slice(5)]);
        });
      }
    } catch {
      // Ignore storage errors
    }

    return () => {
      window.removeEventListener('storage', onUpdate);
      window.removeEventListener('etims-delegates-updated', onUpdate);
    };
  }, [modalOpen, loadSavedPasses]);

  const handleOpenModal = (catName: string) => {
    setSelectedCategory(catName);
    setModalOpen(true);
  };

  return (
    <div className="relative min-h-screen bg-[#FAF8F5] text-[#1C1917] py-12 sm:py-16 overflow-hidden">
      {/* Background Lighting */}
      <div className="pointer-events-none absolute top-10 left-1/4 h-96 w-96 rounded-full bg-[#BF982E]/10 blur-[140px]" />

      <Container className="relative z-10">
        <div className="mb-10 sm:mb-12">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#7B1123]/30 bg-[#7B1123]/10 px-4 py-1.5 text-xs font-mono font-semibold text-[#7B1123] mb-4">
            <CreditCard className="h-3.5 w-3.5" />
            <span>Delegate Registration & Tariff Schedule</span>
          </div>
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div>
              <h1 className="font-heading text-3xl sm:text-4xl md:text-5xl font-black tracking-tight text-[#1C1917]">
                Registration Fees & <span className="text-[#7B1123]">Delegate Categories</span>
              </h1>
              <p className="mt-3 max-w-2xl text-sm sm:text-base text-[#57534E] leading-relaxed">
                ETIMS 2027 welcomes researchers, faculty, industry professionals, and students across eight disciplines. Review the official {isEarlyFeeActive ? 'early-bird' : 'regular'} tariff and register your delegate seat online.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0 self-start lg:self-center">
              <button
                type="button"
                disabled={!registrationStatus.isOpen}
                onClick={() => handleOpenModal('Faculty / Academicians')}
                className={`inline-flex items-center justify-center gap-2 rounded-2xl px-7 py-3.5 text-sm font-bold shadow-md transition-all ${
                  registrationStatus.isOpen
                    ? 'bg-[#7B1123] hover:bg-[#5C1324] text-white cursor-pointer'
                    : 'bg-[#E7E0D6] text-[#78716C] cursor-not-allowed shadow-none'
                }`}
              >
                <Sparkles className={`h-4 w-4 ${registrationStatus.isOpen ? 'text-[#F3D993]' : 'text-[#78716C]'}`} />
                <span>
                  {registrationStatus.isOpen
                    ? 'Register as Delegate Online'
                    : registrationStatus.state === 'paused'
                      ? 'Registrations Paused'
                      : registrationStatus.state === 'scheduled'
                        ? `Opens ${registrationStatus.openAt}`
                        : 'Registrations Closed'}
                </span>
              </button>
            </div>
          </div>

          {!registrationStatus.isOpen && (
            <div
              className={`mt-5 rounded-2xl border px-4 py-3 text-xs flex items-center gap-2.5 ${
                registrationStatus.state === 'paused'
                  ? 'border-amber-300 bg-amber-50/90 text-amber-950'
                  : registrationStatus.state === 'scheduled'
                    ? 'border-sky-300 bg-sky-50/90 text-sky-950'
                    : 'border-red-300 bg-red-50/90 text-red-950'
              }`}
            >
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>
                {registrationStatus.state === 'paused' ? (
                  <>
                    <strong>Registrations Temporarily Paused:</strong> Delegate registrations are currently paused by the conference secretariat. Please check back shortly or contact{' '}
                    <strong>{CONVENOR.email}</strong>.
                  </>
                ) : registrationStatus.state === 'scheduled' ? (
                  <>
                    <strong>Registration Opens Soon:</strong> Online delegate registration will open on{' '}
                    <strong>{registrationStatus.openAt}</strong> (early registration deadline{' '}
                    <strong>{REGISTRATION_TERMS.earlyDeadline}</strong>).
                  </>
                ) : (
                  <>
                    <strong>Registrations Closed:</strong> The delegate registration window for ETIMS 2027 is now closed. For queries, contact{' '}
                    <strong>{CONVENOR.email}</strong>.
                  </>
                )}
              </span>
            </div>
          )}
        </div>

        <ParticipationJourneyStepper currentStep={1} />

        {/* Important Deadlines Callout — Mobile Optimized */}
        <div className="mb-6 sm:mb-10 rounded-2xl border border-[#E7E0D6] bg-white p-3.5 sm:p-5 flex flex-wrap items-center justify-between gap-3 shadow-xs">
          <div className="flex items-center gap-3 min-w-0">
            <Calendar className="h-5 w-5 text-[#7B1123] shrink-0" />
            <div className="text-xs sm:text-sm min-w-0">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                <span className="text-[#57534E]">Early Registration: </span>
                <strong className="text-[#7B1123] font-bold whitespace-nowrap">{REGISTRATION_TERMS.earlyDeadline}</strong>
                <span className="text-[#E7E0D6] hidden sm:inline">|</span>
                <span className="text-[#57534E]">Final Registration: </span>
                <strong className="text-[#BF982E] font-bold whitespace-nowrap">{REGISTRATION_TERMS.finalDeadline}</strong>
              </div>
            </div>
          </div>
          <span className="text-[11px] font-mono text-[#7B1123] bg-[#7B1123]/10 border border-[#7B1123]/25 rounded-lg px-2.5 py-1 font-semibold shrink-0">
            Currency: INR (₹)
          </span>
        </div>

        {/* Categories Table / Cards */}
        <div className="overflow-hidden rounded-2xl sm:rounded-3xl border border-[#E7E0D6] bg-white shadow-md">
          <div className="hidden lg:grid grid-cols-12 gap-4 px-8 py-4 bg-[#5C1324] text-white text-xs font-mono font-bold uppercase tracking-wider">
            <div className="col-span-5">Category & Scope</div>
            <div className="col-span-3 text-center">Early Fee (by {REGISTRATION_TERMS.earlyDeadline})</div>
            <div className="col-span-3 text-center">Regular Fee (by {REGISTRATION_TERMS.finalDeadline})</div>
            <div className="col-span-1 text-right">Badge</div>
          </div>

          <div className="divide-y divide-[#E7E0D6]">
            {REGISTRATION_CATEGORIES.map((cat, idx) => (
              <div
                key={idx}
                className="p-4 sm:p-5 lg:px-8 lg:py-6 grid lg:grid-cols-12 gap-3 sm:gap-4 items-center hover:bg-[#FAF8F5] transition-colors"
              >
                {/* Category Title & Scope */}
                <div className="lg:col-span-5">
                  <div className="flex items-center gap-2 lg:hidden mb-1.5">
                    <span className="rounded-full bg-[#7B1123]/10 border border-[#7B1123]/25 px-2.5 py-0.5 text-[10px] font-mono font-bold text-[#7B1123]">
                      {cat.badge}
                    </span>
                  </div>
                  <h3 className="font-heading text-base sm:text-lg font-bold text-[#1C1917]">
                    {cat.category}
                  </h3>
                  <p className="mt-0.5 text-xs text-[#57534E] leading-relaxed">
                    {cat.scope}
                  </p>
                </div>

                {/* Desktop Fee Columns (Hidden on Mobile) */}
                <div className="hidden lg:flex lg:col-span-3 justify-center items-center">
                  <div
                    className={`rounded-xl border px-4 py-2 text-center ${
                      isEarlyFeeActive
                        ? 'border-[#7B1123]/30 bg-[#7B1123]/5'
                        : 'border-[#E7E0D6] bg-[#FAF8F5]'
                    }`}
                  >
                    <span
                      className={`font-heading text-lg whitespace-nowrap ${
                        isEarlyFeeActive
                          ? 'font-black text-[#7B1123]'
                          : 'font-bold text-[#78716C] line-through decoration-[#78716C]/50'
                      }`}
                    >
                      {cat.earlyFormatted}
                    </span>
                  </div>
                </div>

                <div className="hidden lg:flex lg:col-span-3 justify-center items-center">
                  <div
                    className={`rounded-xl border px-4 py-2 text-center ${
                      !isEarlyFeeActive
                        ? 'border-[#7B1123]/30 bg-[#7B1123]/5'
                        : 'border-[#E7E0D6] bg-[#FAF8F5]'
                    }`}
                  >
                    <span
                      className={`font-heading text-lg whitespace-nowrap ${
                        !isEarlyFeeActive ? 'font-black text-[#7B1123]' : 'font-bold text-[#57534E]'
                      }`}
                    >
                      {cat.regularFormatted}
                    </span>
                  </div>
                </div>

                <div className="hidden lg:flex col-span-1 justify-end">
                  <button
                    type="button"
                    disabled={!registrationStatus.isOpen}
                    onClick={() => handleOpenModal(cat.category)}
                    className={`rounded-xl px-3.5 py-1.5 text-[11px] font-mono font-bold shadow-xs transition-all whitespace-nowrap ${
                      registrationStatus.isOpen
                        ? 'bg-[#7B1123] hover:bg-[#5C1324] text-white cursor-pointer'
                        : 'bg-[#E7E0D6] text-[#78716C] cursor-not-allowed shadow-none'
                    }`}
                  >
                    {registrationStatus.isOpen ? 'Register →' : registrationStatus.label}
                  </button>
                </div>

                {/* Mobile Fee Display (Clean, Symmetrical 2-Column Grid — No Broken Currency Symbols!) */}
                <div className="lg:hidden grid grid-cols-2 gap-2.5 pt-2 border-t border-[#E7E0D6]">
                  <div
                    className={`rounded-xl border p-2.5 text-center ${
                      isEarlyFeeActive
                        ? 'border-[#7B1123]/30 bg-[#7B1123]/5'
                        : 'border-[#E7E0D6] bg-[#FAF8F5]'
                    }`}
                  >
                    <span className="text-[10px] font-mono text-[#57534E] uppercase block mb-0.5">
                      Early ({REGISTRATION_TERMS.earlyDeadline})
                    </span>
                    <span
                      className={`font-heading text-base whitespace-nowrap block ${
                        isEarlyFeeActive
                          ? 'font-black text-[#7B1123]'
                          : 'font-bold text-[#78716C] line-through decoration-[#78716C]/50'
                      }`}
                    >
                      {cat.earlyFormatted}
                    </span>
                  </div>
                  <div
                    className={`rounded-xl border p-2.5 text-center ${
                      !isEarlyFeeActive
                        ? 'border-[#7B1123]/30 bg-[#7B1123]/5'
                        : 'border-[#E7E0D6] bg-[#FAF8F5]'
                    }`}
                  >
                    <span className="text-[10px] font-mono text-[#57534E] uppercase block mb-0.5">
                      Regular ({REGISTRATION_TERMS.finalDeadline})
                    </span>
                    <span
                      className={`font-heading text-base whitespace-nowrap block ${
                        !isEarlyFeeActive ? 'font-black text-[#7B1123]' : 'font-bold text-[#57534E]'
                      }`}
                    >
                      {cat.regularFormatted}
                    </span>
                  </div>
                </div>

                {/* Mobile Full-Width Register Action */}
                <div className="lg:hidden pt-1">
                  <button
                    type="button"
                    disabled={!registrationStatus.isOpen}
                    onClick={() => handleOpenModal(cat.category)}
                    className={`w-full rounded-xl py-2.5 text-xs font-mono font-bold shadow-xs transition-all text-center ${
                      registrationStatus.isOpen
                        ? 'bg-[#7B1123] hover:bg-[#5C1324] text-white cursor-pointer'
                        : 'bg-[#E7E0D6] text-[#78716C] cursor-not-allowed shadow-none'
                    }`}
                  >
                    {registrationStatus.isOpen ? `Register as ${cat.badge} →` : registrationStatus.label}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Saved Passes Banner (If any) */}
        {recentPasses.length > 0 && (
          <div className="mt-8 rounded-2xl border border-[#BF982E]/40 bg-[#FAF8F5] p-5 shadow-xs space-y-3">
            {recentPasses.some((p) => p.utrVerified) && (
              <div className="rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 flex items-start sm:items-center gap-3 text-xs text-emerald-900">
                <BellRing className="h-4 w-4 text-emerald-700 shrink-0 mt-0.5 sm:mt-0" />
                <div>
                  <span className="font-bold">Payment &amp; UTR Verified!</span> Your registration has been confirmed by the NSIT Finance Desk. You can view or print your updated verified QR pass below.
                </div>
              </div>
            )}

            <div className="flex items-center justify-between border-b border-[#E7E0D6] pb-2">
              <span className="font-mono text-xs font-bold uppercase text-[#7B1123] flex items-center gap-1.5">
                <QrCode className="h-4 w-4 text-[#7B1123]" />
                <span>Recent Delegate Passes Issued on this Device</span>
              </span>
              <span className="text-[10px] font-mono text-[#BF982E] font-bold">
                {recentPasses.length} Confirmed Seat(s)
              </span>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3">
              {recentPasses.map((pass, i) => (
                <div key={pass.delegateId || i} className="rounded-xl border border-[#E7E0D6] bg-white p-3.5 shadow-2xs flex flex-col justify-between gap-2.5">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[10px] text-[#7B1123] font-bold">
                        {pass.delegateId}
                      </span>
                      {pass.feeAmount && (
                        <span className="font-mono text-[10px] font-bold text-[#8C6D1F]">
                          {pass.feeAmount}
                        </span>
                      )}
                    </div>
                    <p className="font-heading text-xs font-bold text-[#1C1917] mt-0.5 truncate">
                      {pass.fullName}
                    </p>
                    <span className="text-[10px] text-[#57534E] block truncate">
                      {pass.category}
                    </span>
                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                      {(pass.utrNumber || pass.paymentMode) && (
                        <span className="inline-block rounded-md bg-[#FAF8F5] border border-[#E7E0D6] px-2 py-0.5 font-mono text-[9.5px] font-bold text-[#1C1917]">
                          {pass.utrNumber ? `UTR: ${pass.utrNumber}` : pass.paymentMode}
                        </span>
                      )}
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-mono text-[9.5px] font-bold border ${
                          pass.utrVerified
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : 'bg-amber-50 text-amber-800 border-amber-200'
                        }`}
                      >
                        {pass.utrVerified ? (
                          <>
                            <CheckCircle2 className="h-2.5 w-2.5" />
                            <span>
                              {pass.paymentMode?.toLowerCase().includes('desk')
                                ? 'Desk Paid & Verified'
                                : 'UTR Verified'}
                            </span>
                          </>
                        ) : (
                          <>
                            <Clock className="h-2.5 w-2.5" />
                            <span>
                              {pass.paymentMode?.toLowerCase().includes('desk')
                                ? 'Desk Payment Pending'
                                : pass.correctionRequested ? 'Correction needed • Use pass lookup' : 'Pending Check'}
                            </span>
                          </>
                        )}
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        printDelegatePass({
                          delegateId: pass.delegateId,
                          fullName: pass.fullName,
                          email: pass.email || 'Not Provided',
                          phone: pass.phone || '',
                          institution: pass.institution || 'Academic / Industry Delegate',
                          category: pass.category,
                          badge: pass.badge || 'Delegate',
                          feeAmount: pass.feeAmount || 'As per tariff',
                          presentationType: pass.presentationType || 'Conference Delegate',
                          paymentMode: pass.paymentMode || 'Registration Desk',
                          utrNumber: pass.utrNumber,
                          utrVerified: pass.utrVerified,
                          registeredAt: pass.registeredAt,
                        })
                      }
                      className="inline-flex items-center justify-center gap-1 rounded-lg border border-[#7B1123]/30 bg-[#FAF8F5] hover:bg-[#7B1123] hover:text-white px-2 py-1.5 text-[10.5px] font-bold text-[#7B1123] transition-colors cursor-pointer"
                    >
                      <Printer className="h-3 w-3" />
                      <span>QR Pass</span>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        printFeeReceipt({
                          delegateId: pass.delegateId,
                          fullName: pass.fullName,
                          email: pass.email || 'Not Provided',
                          phone: pass.phone || '',
                          institution: pass.institution || 'Academic / Industry Delegate',
                          category: pass.category,
                          badge: pass.badge || 'Delegate',
                          feeAmount: pass.feeAmount || 'As per tariff',
                          presentationType: pass.presentationType || 'Conference Delegate',
                          paymentMode: pass.paymentMode || 'Registration Desk',
                          utrNumber: pass.utrNumber,
                          utrVerified: pass.utrVerified,
                          utrVerifiedAt: pass.utrVerifiedAt,
                          registeredAt: pass.registeredAt,
                        })
                      }
                      className="inline-flex items-center justify-center gap-1 rounded-lg border border-[#BF982E]/50 bg-[#FAF8F5] hover:bg-[#BF982E]/20 px-2 py-1.5 text-[10.5px] font-bold text-[#8C6D1F] transition-colors cursor-pointer"
                    >
                      <Receipt className="h-3 w-3" />
                      <span>{pass.utrVerified?'Fee Receipt':'Acknowledgement'}</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Cross-Device Registration & UTR Status Lookup */}
        <div className="mt-8 rounded-2xl border border-[#E7E0D6] bg-white p-5 sm:p-6 shadow-xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#7B1123] flex items-center gap-1.5">
                <Search className="h-3.5 w-3.5" />
                <span>Cross-Device Pass &amp; UTR Status Lookup</span>
              </span>
              <h3 className="font-heading text-base sm:text-lg font-bold text-[#1C1917] mt-0.5">
                Check Payment Status or Re-Download Pass &amp; Fee Receipt
              </h3>
            </div>
            {lookupStep !== 'idle' && (
              <button
                type="button"
                onClick={() => {
                  setLookupStep('idle');
                  setLookupOtp('');
                  setLookupError('');
                  setLookupResults([]);setLookupToken('');
                }}
                className="text-xs font-mono font-bold text-[#7B1123] hover:underline cursor-pointer"
              >
                Lookup Another ID
              </button>
            )}
          </div>

          {lookupStep === 'idle' && (
            <div className="space-y-2.5">
              <div className="inline-flex rounded-xl border border-[#E7E0D6] bg-[#FAF8F5] p-1 gap-1">
                <button
                  type="button"
                  onClick={() => {
                    setLookupMode('id');
                    setLookupError('');
                  }}
                  className={`rounded-lg px-3 py-1 text-[11px] font-mono font-bold transition-colors cursor-pointer ${
                    lookupMode === 'id'
                      ? 'bg-[#7B1123] text-white'
                      : 'text-[#57534E] hover:text-[#1C1917]'
                  }`}
                >
                  By Pass ID
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setLookupMode('email');
                    setLookupError('');
                  }}
                  className={`rounded-lg px-3 py-1 text-[11px] font-mono font-bold transition-colors cursor-pointer ${
                    lookupMode === 'email'
                      ? 'bg-[#7B1123] text-white'
                      : 'text-[#57534E] hover:text-[#1C1917]'
                  }`}
                >
                  Forgot Pass ID? (By Email)
                </button>
              </div>

              <form onSubmit={handleSendLookupOtp} className="flex flex-col sm:flex-row gap-2.5">
                {lookupMode === 'id' ? (
                  <input
                    type="text"
                    value={lookupId}
                    onChange={(e) => setLookupId(e.target.value.toUpperCase())}
                    placeholder="Enter Delegate Pass ID (e.g., ETIMS27-FAC-1234)"
                    className="flex-1 rounded-xl border border-[#E7E0D6] bg-[#FAF8F5] px-4 py-2.5 font-mono text-xs sm:text-sm text-[#1C1917] focus:border-[#7B1123] focus:outline-none"
                  />
                ) : (
                  <input
                    type="email"
                    value={lookupEmail}
                    onChange={(e) => setLookupEmail(e.target.value)}
                    placeholder="Enter your registered email address"
                    className="flex-1 rounded-xl border border-[#E7E0D6] bg-[#FAF8F5] px-4 py-2.5 text-xs sm:text-sm text-[#1C1917] focus:border-[#7B1123] focus:outline-none"
                  />
                )}
                <button
                  type="submit"
                  disabled={lookupLoading}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#7B1123] hover:bg-[#5C1324] disabled:opacity-60 px-5 py-2.5 text-xs font-bold text-white transition-all cursor-pointer shrink-0"
                >
                  {lookupLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />}
                  <span>Send Email OTP</span>
                </button>
              </form>
            </div>
          )}

          {lookupStep === 'otp_sent' && (
            <form onSubmit={handleVerifyLookupOtp} className="space-y-2.5">
              <p className="text-xs text-[#57534E]">
                Enter the 6-digit verification code sent to <strong className="text-[#1C1917]">{lookupMaskedEmail}</strong>:
              </p>
              <div className="flex flex-col sm:flex-row gap-2.5">
                <input
                  type="text"
                  maxLength={6}
                  value={lookupOtp}
                  onChange={(e) => setLookupOtp(e.target.value.replace(/\D/g, ''))}
                  placeholder="6-digit OTP"
                  className="sm:w-48 rounded-xl border border-[#E7E0D6] bg-[#FAF8F5] px-4 py-2.5 font-mono text-sm tracking-widest text-[#1C1917] focus:border-[#7B1123] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={lookupLoading}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#7B1123] hover:bg-[#5C1324] disabled:opacity-60 px-5 py-2.5 text-xs font-bold text-white transition-all cursor-pointer"
                >
                  {lookupLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
                  <span>Verify &amp; View Status</span>
                </button>
              </div>
            </form>
          )}

          {lookupError && (
            <p className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-xl px-3 py-2">
              {lookupError}
            </p>
          )}

          {lookupStep === 'verified' && lookupResults.length > 0 && (
            <div className="space-y-3">
              {lookupResults.map((lookupResult) => (
                <div key={lookupResult.delegateId} className="rounded-xl border border-[#BF982E]/40 bg-[#FAF8F5] p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-[#7B1123]">{lookupResult.delegateId}</span>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-mono text-[10px] font-bold border ${
                          lookupResult.utrVerified
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : 'bg-amber-50 text-amber-800 border-amber-200'
                        }`}
                      >
                        {lookupResult.utrVerified ? (
                          <>
                            <CheckCircle2 className="h-3 w-3" />
                            <span>
                              {lookupResult.paymentMode?.toLowerCase().includes('desk')
                                ? 'Desk Paid & Verified'
                                : 'UTR Verified'}
                            </span>
                          </>
                        ) : (
                          <>
                            <Clock className="h-3 w-3" />
                            <span>
                              {lookupResult.paymentMode?.toLowerCase().includes('desk')
                                ? 'Desk Payment Pending'
                                : lookupResult.rejectionReason ? 'Correction requested' : 'Pending Finance Verification'}
                            </span>
                          </>
                        )}
                      </span>
                    </div>
                    <p className="font-heading text-sm font-bold text-[#1C1917]">
                      {lookupResult.fullName} {lookupResult.institution ? `• ${lookupResult.institution}` : ''}
                    </p>
                    <p className="text-xs text-[#57534E]">
                      {lookupResult.category} • {lookupResult.feeAmount || 'As per tariff'}
                      {lookupResult.utrNumber ? ` • UTR: ${lookupResult.utrNumber}` : ''}
                    </p>
                  </div>

                  {lookupResult.rejectionReason&&<ProofCorrection pass={lookupResult} token={lookupToken} onSaved={utr=>{
                    const update = (item:SavedDelegatePass) => item.delegateId===lookupResult.delegateId
                    ? {...item,utrNumber:utr,rejectionReason:undefined,correctionRequested:false,proofChanged:true} : item;
                  setLookupResults(prev=>prev.map(update));
                  setRecentPasses(prev=>prev.map(update));
                  try {
                    const saved=JSON.parse(localStorage.getItem('etims_delegates')||'[]');
                    localStorage.setItem('etims_delegates', JSON.stringify(saved.map(update)));
                  } catch { /* The updated record is already saved on the server. */ }
                  }}/>}
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        printDelegatePass({
                          delegateId: lookupResult.delegateId,
                          fullName: lookupResult.fullName,
                          email: lookupResult.email || 'Not Provided',
                          phone: lookupResult.phone || '',
                          institution: lookupResult.institution || 'Academic / Industry Delegate',
                          category: lookupResult.category,
                          badge: lookupResult.badge || 'Delegate',
                          feeAmount: lookupResult.feeAmount || 'As per tariff',
                          presentationType: lookupResult.presentationType || 'Conference Delegate',
                          paymentMode: lookupResult.paymentMode || 'Registration Desk',
                          utrNumber: lookupResult.utrNumber,
                          utrVerified: lookupResult.utrVerified,
                          registeredAt: lookupResult.registeredAt,
                        })
                      }
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#7B1123] hover:bg-[#5C1324] px-3.5 py-2 text-xs font-bold text-white cursor-pointer"
                    >
                      <Printer className="h-3.5 w-3.5 text-[#F3D993]" />
                      <span>Print QR Pass</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        printFeeReceipt({
                          delegateId: lookupResult.delegateId,
                          fullName: lookupResult.fullName,
                          email: lookupResult.email || 'Not Provided',
                          phone: lookupResult.phone || '',
                          institution: lookupResult.institution || 'Academic / Industry Delegate',
                          category: lookupResult.category,
                          badge: lookupResult.badge || 'Delegate',
                          feeAmount: lookupResult.feeAmount || 'As per tariff',
                          presentationType: lookupResult.presentationType || 'Conference Delegate',
                          paymentMode: lookupResult.paymentMode || 'Registration Desk',
                          utrNumber: lookupResult.utrNumber,
                          utrVerified: lookupResult.utrVerified,
                          utrVerifiedAt: lookupResult.utrVerifiedAt,
                          registeredAt: lookupResult.registeredAt,
                        })
                      }
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[#BF982E]/50 bg-white hover:bg-[#BF982E]/10 px-3.5 py-2 text-xs font-bold text-[#7B1123] cursor-pointer"
                    >
                      <Receipt className="h-3.5 w-3.5 text-[#8C6D1F]" />
                      <span>{lookupResult.utrVerified?'Print Fee Receipt':'Print Acknowledgement'}</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Delegate Entitlements & Inclusions */}
        <div className="mt-12 rounded-3xl border border-[#E7E0D6] bg-white p-6 sm:p-8 space-y-6 shadow-md">
          <div className="flex items-center gap-2.5 text-[#7B1123]">
            <CheckCircle2 className="h-5 w-5" />
            <h3 className="font-heading text-xl font-bold text-[#1C1917]">
              Delegate Registration Inclusions
            </h3>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {INCLUSIONS.map((item, i) => (
              <div
                key={i}
                className="flex items-start gap-2.5 rounded-2xl border border-[#E7E0D6] bg-[#FAF8F5] p-3.5 text-xs text-[#57534E]"
              >
                <CheckCircle2 className="h-4 w-4 text-[#BF982E] shrink-0 mt-0.5" />
                <span className="text-[#1C1917] font-medium leading-snug">{item}</span>
              </div>
            ))}
          </div>

          <div className="pt-4 border-t border-[#E7E0D6] text-xs text-[#57534E] leading-relaxed">
            <p>
              <strong className="text-[#1C1917]">Official Note:</strong> {REGISTRATION_TERMS.inclusions}
            </p>
          </div>
        </div>

        {/* Registration Support Desk */}
        <div className="mt-8 rounded-2xl border border-[#E7E0D6] bg-white p-6 flex flex-col sm:flex-row items-center justify-between gap-4 shadow-sm">
          <div className="text-xs text-[#57534E]">
            <span>For group registration queries or institutional facilitation, contact the Convenor Secretariat.</span>
          </div>
          <a
            href={`mailto:${CONVENOR.email}?subject=ETIMS%202027%20Registration%20Inquiry`}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#7B1123] hover:bg-[#5C1324] px-5 py-2.5 text-xs font-bold text-white shadow-md transition-all shrink-0"
          >
            <span>Contact Secretariat</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </a>
        </div>
      </Container>

      {/* Interactive Delegate Pass Generator Modal */}
      <DelegateRegistrationModal
        key={`${selectedCategory}-${modalOpen}`}
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        defaultCategory={selectedCategory}
      />
    </div>
  );
}
