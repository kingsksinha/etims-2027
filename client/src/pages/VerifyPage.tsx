import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Clock,
  MapPin,
  Search,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { guardedFetch } from '../utils/apiGuard';

interface VerifiedCredential {
  delegateId: string;
  fullName: string;
  institution: string;
  category: string;
  badge: string;
  presentationType: string;
  paymentMode?: string;
  correctionRequested?:boolean;
  utrVerified: boolean;
  checkedInDay1: boolean;
  checkedInDay2: boolean;
  registeredAt: string | null;
}

export default function VerifyPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialId = (searchParams.get('id') || '').trim().toUpperCase();

  const [inputId, setInputId] = useState(initialId);
  const [loading, setLoading] = useState(Boolean(initialId));
  const [credential, setCredential] = useState<VerifiedCredential | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!initialId) return;
    let cancelled = false;
    guardedFetch(`/api/contact?resource=verify&id=${encodeURIComponent(initialId)}`)
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (cancelled) return;
        if (!res.ok || !data?.found || !data?.credential) {
          setCredential(null);
          setErrorMsg(data?.message || 'No delegate credential found for this Pass ID.');
        } else {
          setErrorMsg(null);
          setCredential(data.credential);
        }
      })
      .catch(() => {
        if (cancelled) return;
        setCredential(null);
        setErrorMsg('Unable to reach the verification server. Please try again shortly.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [initialId]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = inputId.trim().toUpperCase();
    if (!clean) return;
    setLoading(true);
    setErrorMsg(null);
    setCredential(null);
    setSearchParams({ id: clean });
  };

  return (
    <div className="relative min-h-screen bg-midnight text-light-text py-10 sm:py-16 px-4 sm:px-6">
      <div className="max-w-2xl mx-auto space-y-6">
        <div className="text-center space-y-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-maroon/20 bg-maroon/5 px-3 py-1 font-mono text-[11px] font-bold uppercase tracking-wider text-maroon">
            <ShieldCheck className="h-3.5 w-3.5" />
            Official Credential Verification
          </span>
          <h1 className="font-heading text-2xl sm:text-3xl font-extrabold text-light-text">
            Verify ETIMS 2027 Delegate Pass
          </h1>
          <p className="text-sm text-muted-text max-w-lg mx-auto">
            Scan any Delegate I-Card QR code or enter a Delegate Pass ID below to verify its
            live registration and UTR confirmation status with the Secretariat.
          </p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="rounded-2xl border border-surface-border bg-white p-4 sm:p-5 shadow-sm flex flex-col sm:flex-row gap-3"
        >
          <div className="relative flex-1">
            <Search className="h-4 w-4 text-muted-text absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={inputId}
              onChange={(e) => setInputId(e.target.value.toUpperCase())}
              placeholder="Enter Pass ID (e.g. ETIMS27-FAC-4608)"
              aria-label="Delegate Pass ID"
              className="w-full rounded-xl border border-surface-border bg-midnight pl-10 pr-4 py-2.5 font-mono text-sm font-bold text-light-text focus:border-maroon focus:bg-white focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={loading || !inputId.trim()}
            className="rounded-xl bg-maroon hover:bg-maroon/90 px-5 py-2.5 text-sm font-bold text-white transition-colors cursor-pointer disabled:opacity-50 shrink-0"
          >
            {loading ? 'Verifying...' : 'Verify Credential'}
          </button>
        </form>

        {loading && (
          <div className="rounded-2xl border border-surface-border bg-white p-8 text-center text-sm text-muted-text">
            Checking official ETIMS 2027 registry...
          </div>
        )}

        {!loading && errorMsg && (
          <div className="rounded-2xl border border-red-200 bg-red-50/70 p-6 flex items-start gap-3">
            <AlertCircle className="h-5 w-5 text-red-700 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <div className="font-bold text-red-900 text-sm">Credential Not Verified</div>
              <p className="text-xs text-red-800">{errorMsg}</p>
            </div>
          </div>
        )}

        {!loading && credential && (
          <div className="rounded-2xl border-2 border-[#BF982E] bg-white overflow-hidden shadow-md">
            <div className="bg-gradient-to-r from-[#5C1324] to-[#7B1123] px-6 py-4 text-white flex flex-wrap items-center justify-between gap-3 border-b-2 border-[#BF982E]">
              <div>
                <div className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#F3D993]">
                  ETIMS 2027 • NSIT Bihta, Patna
                </div>
                <div className="font-heading text-lg font-bold">
                  Official Delegate Credential
                </div>
              </div>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-mono text-[11px] font-bold border ${
                  credential.utrVerified
                    ? 'bg-emerald-600 text-white border-emerald-400'
                    : 'bg-amber-100 text-amber-900 border-amber-300'
                }`}
              >
                {credential.utrVerified ? (
                  <>
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>
                      {credential.paymentMode?.toLowerCase().includes('desk')
                        ? 'DESK PAID & VERIFIED'
                        : 'UTR VERIFIED • CONFIRMED'}
                    </span>
                  </>
                ) : (
                  <>
                    <Clock className="h-3.5 w-3.5" />
                    <span>
                      {credential.correctionRequested ? 'PAYMENT CORRECTION REQUESTED' : credential.paymentMode?.toLowerCase().includes('desk')
                        ? 'DESK PAYMENT PENDING'
                        : 'PROVISIONAL • UTR PENDING'}
                    </span>
                  </>
                )}
              </span>
            </div>

            <div className="p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-surface-border pb-4">
                <div>
                  <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-muted-text">
                    Delegate Name
                  </div>
                  <div className="font-heading text-2xl font-extrabold text-light-text">
                    {credential.fullName}
                  </div>
                  <div className="text-sm font-medium text-muted-text">
                    {credential.institution}
                  </div>
                </div>
                <div className="text-left sm:text-right">
                  <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-muted-text">
                    Delegate Pass ID
                  </div>
                  <div className="font-mono text-lg font-black text-maroon">
                    {credential.delegateId}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div className="rounded-xl border border-surface-border bg-midnight p-3.5">
                  <div className="font-mono text-[10px] font-bold uppercase text-muted-text">
                    Category Tier
                  </div>
                  <div className="font-bold text-light-text mt-1">
                    {credential.badge || credential.category}
                  </div>
                </div>
                <div className="rounded-xl border border-surface-border bg-midnight p-3.5">
                  <div className="font-mono text-[10px] font-bold uppercase text-muted-text">
                    Participation Role
                  </div>
                  <div className="font-bold text-light-text mt-1">
                    {credential.presentationType || 'Conference Delegate'}
                  </div>
                </div>
              </div>

              {(credential.checkedInDay1 || credential.checkedInDay2) && (
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <span className="inline-flex items-center gap-1 text-[11px] font-mono font-bold text-muted-text">
                    <UserCheck className="h-3.5 w-3.5 text-emerald-700" />
                    Venue Attendance:
                  </span>
                  {credential.checkedInDay1 && (
                    <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 font-mono text-[10.5px] font-bold text-emerald-800">
                      Day 1 Checked In
                    </span>
                  )}
                  {credential.checkedInDay2 && (
                    <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 font-mono text-[10.5px] font-bold text-emerald-800">
                      Day 2 Checked In
                    </span>
                  )}
                </div>
              )}

              <div className="rounded-xl bg-midnight border border-surface-border px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-text">
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="h-3.5 w-3.5 text-maroon" />
                  23–24 July 2027
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5 text-maroon" />
                  NSIT Campus, Amhara, Bihta, Patna
                </span>
              </div>
            </div>
          </div>
        )}

        <div className="text-center text-xs text-muted-text">
          Need assistance with your registration?{' '}
          <Link to="/contact" className="font-bold text-maroon hover:underline">
            Contact Secretariat
          </Link>
        </div>
      </div>
    </div>
  );
}
