import QRCode from 'qrcode';
function PassCode({ id, demo }: { id: string; demo: boolean }) {
  const [code, setCode] = useState('');
  useEffect(() => {
    let active = true;
    QRCode.toDataURL(location.origin + (demo ? '/demo' : '/verify?id=' + encodeURIComponent(id)), {
      width: 260,
      margin: 3,
    })
      .then((data) => {
        if (active) setCode(data);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [id, demo]);
  return code ? <img src={code} alt={demo ? 'Open the sample dashboard' : 'Verify delegate pass'} /> : null;
}
import { lazy, Suspense, useEffect, useState } from 'react';
import { useSiteConfig } from '../context/SiteConfigContext';
import Loading from '../components/common/Loading';
import { Link } from 'react-router-dom';
import { BedDouble, Award, FileText, Wallet, Printer, ArrowRight, LockKeyhole } from 'lucide-react';
import { printDelegatePass, printFeeReceipt } from '../utils/printPass';
import { AwardSheet, type AwardRecord } from './Certificate';
import './hub.css';

const PaperForm=lazy(()=>import('../components/modals/PaperSubmissionModal'));

type Pass = Parameters<typeof printDelegatePass>[0] & {
  utrVerifiedAt?: string;
  rejectionReason?: string;
  submissionGrant?: string;
  stayGrant?: string;
  accommodationRequested?: boolean;
  photoDataUrl?: string;
  certificate: AwardRecord | null;
  paper: { coAuthors?: string[]; title: string; track: string; status: string } | null;
};
function DelegatePortrait({ pass }: { pass: Pass }) {
  const [failed, setFailed] = useState(false);
  if (pass.photoDataUrl && !failed) {
    return <img className="hub-portrait" src={pass.photoDataUrl} alt={pass.fullName} onError={() => setFailed(true)} />;
  }
  const names = pass.fullName.trim().split(/\s+/);
  const initials = (names[0].slice(0, 1) + (names.length > 1 ? names[names.length - 1].slice(0, 1) : '')).toUpperCase();
  return <span className="hub-portrait" aria-hidden="true">{initials || '•'}</span>;
}

const sample: Pass = {
  delegateId: 'SAMPLE-01',
  fullName: 'Asha Rao',
  institution: 'Example Institute of Technology',
  category: 'Research scholar',
  feeAmount: '₹1,500',
  badge: 'Scholar',
  presentationType: 'Oral',
  paymentMode: 'UPI',
  registeredAt: 'Sample',
  phone: '',
  email: '',
  utrVerified: true,
  certificate: {
    id: 'SAMPLE-ONLY',
    issuedAt: '2027-07-24',
    fullName: 'Asha Rao',
    institution: 'Example Institute of Technology',
  },
  paper: {
    title: 'Smart irrigation for small farms using low-cost sensors',
    track: 'Internet of Things',
    status: 'Accepted',
  },
};
const examples = [
  sample,
  {
    ...sample,
    delegateId: 'SAMPLE-02',
    fullName: 'Kabir Sen',
    category: 'Undergraduate',
    feeAmount: '₹800',
    paymentMode: 'Desk',
    utrVerified: false,
    certificate: null,
    paper: null,
  },
];
function Accommodation({pass, demo, active}: {pass: Pass; demo: boolean; active: boolean}) {
  const [answer, setAnswer] = useState(pass.accommodationRequested);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  async function save(requested: boolean) {
    if (saving || answer === requested) return;
    setSaving(true);
    setError('');
    try {
      if (!demo) {
        const response = await fetch('/api/contact?resource=accommodation', {
          method: 'POST', headers: {'Content-Type':'application/json'},
          body: JSON.stringify({delegateId:pass.delegateId, email:pass.email, token:pass.stayGrant, requested}),
          signal: AbortSignal.timeout(15000),
        });
        const data = await response.json();
        if (!response.ok || !data.success || data.requested !== requested) {
          setError(data.message || 'Could not save. Please try again.');
          return;
        }
      }
      setAnswer(requested);
    } catch {
      setError('Could not confirm your response. Please try again.');
    } finally {
      setSaving(false);
    }
  }
  if (!active) return null;
  const unavailable = !demo && !pass.stayGrant;
  return (
    <section className="hub-stay">
      <h3><BedDouble />Accommodation request</h3>
      <h2 id="stay-question">Do you need accommodation?</h2>
      <p>A request does not guarantee a room.</p>
      <div role="group" aria-labelledby="stay-question" className="stay-options">
        {[true,false].map(value => (
          <button key={String(value)} type="button" aria-pressed={answer===value}
            disabled={saving || unavailable} onClick={()=>save(value)}>
            {value ? 'Yes' : 'No'}
          </button>
        ))}
      </div>
      <p role="status">{unavailable ? 'Sign in again to update your response.' : saving ? 'Saving…' :
        error || (answer === undefined ? 'Select an option to save your response.' :
        (demo ? 'Sample response' : 'Saved') + (answer ? ' · Accommodation requested' : ' · No accommodation needed'))}</p>
    </section>
  );
}

function Records({
  expiresAt,
  passes,
  demo,
  unavailable,
  exit,
}: {
  expiresAt: number;
  passes: Pass[];
  demo: boolean;
  unavailable: boolean;
  exit: () => void;
}) {
  const [i, select] = useState(0);
  const [opened, open] = useState(false);
  const {submissionStatus}=useSiteConfig();
  const [writing,setWriting]=useState(false);
  const [submitted,setSubmitted]=useState<Record<string,Pass['paper']>>({});
  const selected=passes[i];
  const pass={...selected,paper:submitted[selected.delegateId] || selected.paper};
  const [latest,setLatest]=useState<{id:string;status:string}|null>(null);
  const [notice,setNotice]=useState('');
  const [refresh,setRefresh]=useState(0);
  const id=pass.delegateId;
  const title=pass.paper?.title;
  const status=latest?.id===id ? latest.status : pass.paper?.status;
  useEffect(()=>{
    if(demo||!title)return;
    const ctrl=new AbortController();
    let loading=false;
    async function update(){
      if(loading||document.hidden)return;
      loading=true;
      setNotice('Checking status…');
      try{
        const res=await fetch('/api/contact?resource=submissions&trackingId='+encodeURIComponent(id),{signal:ctrl.signal,cache:'no-store'});
        const {submission}=await res.json();
        if(!res.ok||submission?.trackingId!==id||submission.paperTitle!==title||!submission.reviewStatus)throw Error();
        if(!ctrl.signal.aborted){
          setLatest({id,status:submission.reviewStatus});
          setNotice('Checked '+new Date().toLocaleTimeString('en-IN',{hour:'2-digit',minute:'2-digit'}));
        }
      }catch{if(!ctrl.signal.aborted)setNotice('Showing last known status.')}
      finally{loading=false}
    }
    void update();
    const timer=window.setInterval(update,90000);
    return ()=>{ctrl.abort();clearInterval(timer)};
  },[id,title,demo,refresh]);
  return (
    <>
      <div className="hub-head">
        <h1>My ETIMS</h1>
        {!demo && (
          <button className="hub-link" onClick={exit}>
            Sign out
          </button>
        )}
        {passes.length > 1 && (
          <label className="hub-select">
            {demo ? 'Sample delegate' : 'Choose a pass'}
            <select
              value={i}
              onChange={(e) => {
                select(Number(e.target.value));
                open(false);
              }}
            >
              {passes.map((d, j) => (
                <option key={d.delegateId} value={j}>
                  {d.fullName} · {d.delegateId}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
      <div className="hub-ticket" key={pass.delegateId}>
        <DelegatePortrait pass={pass} />
        <div>
          <p>ETIMS 2027 · {pass.category}</p>
          <h2>{pass.fullName}</h2>
          <div>{pass.institution}</div>
        </div>
        <div>
          <PassCode id={pass.delegateId} demo={demo} />
          <code>{pass.delegateId}</code>
          {!demo && (
            <button onClick={() => printDelegatePass(pass)}>
              <Printer size={16} /> Print QR pass
            </button>
          )}
        </div>
      </div>
      <div className="hub-cards">
        <section>
          <h3>
            <Wallet />
            Registration fee
          </h3>
          <h2>
            {pass.feeAmount}
            <small className={pass.utrVerified ? 'paid' : 'await'}>
              {pass.utrVerified ? 'Verified' : pass.rejectionReason ? 'Correction needed' : 'Pending'}
            </small>
          </h2>
          <p>
            {pass.paymentMode}
            {pass.rejectionReason ? ' · ' + pass.rejectionReason : ''}
          </p>
          {!demo &&
            (pass.utrVerified ? (
              <button className="hub-link" onClick={() => printFeeReceipt(pass)}>
                Print fee receipt
              </button>
            ) : (
              <Link to="/registration#pass-lookup" className="hub-link">
                Payment help and corrections
              </Link>
            ))}
        </section>
        <section>
          <h3>
            <FileText />
            Manuscript
          </h3>
          <h2>{unavailable ? 'Status unavailable' : status || 'No linked paper'}</h2>
          <p>{pass.paper?.title || (unavailable?'Check your submission status before trying again.':demo?'Use your delegate pass ID for submission.':'Your pass and author details will be filled in automatically.')}</p>
          {pass.paper && <>
            <p>{pass.paper.track}</p>
            {!!pass.paper.coAuthors?.length && <p>Co-authors · {pass.paper.coAuthors.join(', ')}</p>}
            <ol aria-label="Manuscript review stages" className="review-line">
              {['Submitted','Plagiarism Check','Under Review','Accepted'].map(stage=>
                <li key={stage} aria-current={stage===status?'step':undefined}>
                  {stage}{stage===status?' · Current':''}
                </li>)}
            </ol>
            <small aria-live="polite">{demo?'Example status':notice}</small>
          </>}
          {!demo && (
            <div className="hub-manuscript-actions">
              {pass.paper && (
                <button className="hub-link" disabled={notice==='Checking status…'} onClick={()=>setRefresh(v=>v+1)}>
                  Refresh review status
                </button>
              )}
              {!pass.paper && !unavailable && (
                <button className="hub-action" disabled={!submissionStatus.isOpen} onClick={()=>setWriting(true)}>
                  <FileText size={17}/>{submissionStatus.isOpen?'Submit paper':submissionStatus.label}
                </button>
              )}
              <Link className="hub-link" to={pass.paper || unavailable ? '/submission?tab=status#paper-tools' : '/submission'}>
                {pass.paper || unavailable ? 'Track manuscript' : 'Author guidelines'}
              </Link>
            </div>
          )}
          {!demo && writing && <Suspense fallback={<Loading message="Opening submission form…"/>}>
            <PaperForm isOpen expiresAt={expiresAt} dashboardPass={selected} onClose={()=>setWriting(false)}
              onSubmitted={record=>setSubmitted(prev=>({...prev,[record.trackingId]:{
                title:record.paperTitle,track:record.trackTitle,status:'Submitted',coAuthors:record.coAuthors
              }}))}/>
          </Suspense>}
        </section>
        {passes.map((entry,index)=>(
          <Accommodation key={entry.delegateId} pass={entry} demo={demo} active={index===i} />
        ))}
        <section>
          <h3>
            <Award />
            Participation certificate
          </h3>
          <h2>{pass.certificate ? 'Available' : 'Not issued or inactive'}</h2>
          {pass.certificate ? (
            <button
              className="hub-link"
              aria-expanded={opened}
              onClick={() => {
                open(!opened);
                if (!opened)
                  requestAnimationFrame(() =>
                    document.querySelector('.award-wrap')?.scrollIntoView({ block: 'start' }),
                  );
              }}
            >
              {opened ? 'Hide certificate' : demo ? 'View sample certificate' : 'View certificate & QR'}
            </button>
          ) : (
            <p>The secretariat issues participation certificates after verified payment and paper submission.</p>
          )}
        </section>
      </div>
      {opened && pass.certificate && <AwardSheet award={pass.certificate} sample={demo} />}
      {!demo && (
        <p className="hub-note">
          Snapshot at sign-in. Sign in again for updates. This view closes after 15 minutes.
        </p>
      )}
    </>
  );
}
export default function Dashboard({ demo = false }: { demo?: boolean }) {
  const [identity, setIdentity] = useState('');
  const [otp, setOtp] = useState('');
  const [sent, setSent] = useState('');
  const [expiresAt,setExpiresAt]=useState(0);
  const [passes, setPasses] = useState<Pass[]>([]);
  const [unavailable, setUnavailable] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  function exit() {
    setPasses([]);
    setSent('');
    setIdentity('');
    setOtp('');
    setError('');
  }
  useEffect(() => {
    if (!passes.length) return;
    const deadline = expiresAt;
    function expire() {
      if (Date.now() >= deadline) exit();
    }
    const timer = setTimeout(exit, Math.max(0,deadline-Date.now()));
    document.addEventListener('visibilitychange', expire);
    window.addEventListener('pagehide', exit);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', expire);
      window.removeEventListener('pagehide', exit);
    };
  }, [passes.length, expiresAt]);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy || demo) return;
    const value = identity.trim();
    if (!(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) || /^ETIMS27-[A-Z0-9]+-\d{4}$/i.test(value)))
      return setError('Enter your registration email or valid ETIMS27 pass ID.');
    setBusy(true);
    setError('');
    try {
      const res = await fetch('/api/contact?resource=delegate-prefill', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        cache: 'no-store',
        signal: AbortSignal.timeout(20000),
        body: JSON.stringify({
          purpose: 'dashboard',
          action: sent ? 'verify_otp' : 'send_otp',
          ...(value.includes('@') ? { email: value } : { delegateId: value }),
          otp,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw Error(data.message || 'Could not verify this registration.');
      if (!sent) {
        setSent(data.maskedEmail || 'your email');
        if (import.meta.env.DEV && data.demoOtp) setOtp(data.demoOtp);
      } else if (data.delegates?.length) {
        setExpiresAt(Date.now()+900000);
        setPasses(data.delegates);
        setUnavailable(!!data.papersUnavailable);
        setOtp('');
        setSent('');
        setIdentity('');
      } else throw Error('No passes returned. Please try again.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Connection failed. Please retry.');
    } finally {
      setBusy(false);
    }
  }
  if (demo && new URLSearchParams(location.search).get('certificate') === 'sample' && sample.certificate) {
    return (
      <div className="hub">
        <div className="hub-demo">Presentation mode · Fictional record</div>
        <div className="hub-inner">
          <a className="hub-link" href="/demo">
            ← Sample dashboard
          </a>
          <h1>Sample certificate match</h1>
          <p>This example has no official validity. No live records were checked.</p>
          <AwardSheet award={sample.certificate} sample />
        </div>
      </div>
    );
  }
  return (
    <div className="hub">
      {demo && <div className="hub-demo">ETIMS 2027 · Presentation mode · Fictional records only</div>}
      <div className="hub-inner">
        {demo || passes.length ? (
          <Records expiresAt={expiresAt} demo={demo} passes={demo ? examples : passes} unavailable={unavailable} exit={exit} />
        ) : (
          <div className="hub-login">
            <div>
              <img src="/assets/nsit-building-real.jpg" alt="NSIT Bihta" />
              <div>
                <p>ETIMS 2027</p>
                <h1>My ETIMS</h1>
                <p>Your pass, payments, paper status and certificates in one place.</p>
              </div>
            </div>
            <form onSubmit={submit}>
              <LockKeyhole size={28} />
              <h2>{sent ? 'Check your email' : 'Delegate sign-in'}</h2>
              {sent ? (
                <>
                  <p>Enter the six-digit code sent to {sent}. It expires in five minutes.</p>
                  <label>
                    Verification code
                    <input
                      required
                      autoComplete="one-time-code"
                      pattern="[0-9]{6}"
                      inputMode="numeric"
                      maxLength={6}
                      value={otp}
                      onChange={(e) => setOtp(e.target.value)}
                    />
                  </label>
                </>
              ) : (
                <label>
                  Registered email or pass ID
                  <input
                    required
                    maxLength={254}
                    value={identity}
                    placeholder="Email or ETIMS27-FAC-1234"
                    onChange={(e) => setIdentity(e.target.value)}
                  />
                </label>
              )}
              {error && <p role="alert">{error}</p>}
              <button className="hub-action" disabled={busy}>
                {busy ? 'Please wait…' : sent ? 'Open dashboard' : 'Send email code'} <ArrowRight size={16} />
              </button>
              {sent ? (
                <button
                  disabled={busy}
                  className="hub-link"
                  type="button"
                  onClick={() => {
                    setSent('');
                    setOtp('');
                    setError('');
                  }}
                >
                  Change details or request a new code
                </button>
              ) : (
                <Link className="hub-link" to="/registration">
                  Register for ETIMS 2027
                </Link>
              )}
            </form>
          </div>
        )}
        {!demo && (
          <div className="hub-links">
            <Link to="/certificate">Verify a certificate</Link>
            <a href="/demo" target="_blank" rel="noopener noreferrer">
              Presentation mode ↗
            </a>
          </div>
        )}
      </div>
    </div>
  );
}
