import { useEffect, useState } from 'react';
import { useSearchParams, useLocation, Link } from 'react-router-dom';
import { CustomAward } from './CustomAward';
import QRCode from 'qrcode';
import { ShieldCheck, Printer } from 'lucide-react';
import './hub.css';
export interface AwardRecord {
  id: string;
  fullName: string;
  institution: string;
  issuedAt: string;
  templateId?: string;
}
export function AwardSheet({ award, sample = false }: { award: AwardRecord; sample?: boolean }) {
  const [ready,setReady]=useState('');
  const [qr, setQr] = useState('');
  const url =
    window.location.origin +
    (sample ? '/demo?certificate=sample' : '/certificate?id=' + encodeURIComponent(award.id));
  useEffect(() => {
    let active = true;
    QRCode.toDataURL(url, { width: 320, margin: 2 })
      .then((data) => {
        if (active) setQr(data);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [url]);
  return (
    <section className="award-wrap">
      {award.templateId ? <CustomAward key={award.id} award={award} qr={qr} onReady={()=>setReady(award.id)} endpoint={'/api/contact?resource=certificate-template&id='+award.templateId}/> : <div className="award-sheet">
        <div className="award-brand">
          <img src="/assets/nsit-logo.png" alt="NSIT" />
          ETIMS 2027
          <img src="/assets/etims-logo.png" alt="ETIMS" />
        </div>
        <p>Netaji Subhas Institute of Technology · Bihta, Patna</p>
        <h2>Certificate of Participation</h2>
        <p>This certifies that</p>
        <strong>{award.fullName}</strong>
        <p>{award.institution}</p>
        <p>
          participated in the National Conference on Emerging Technologies, Innovation and Multidisciplinary
          Studies.
        </p>
        <div className="award-foot">
          <div>
            <p>
              {sample
                ? 'Sample only · No official validity'
                : 'Issued ' +
                  new Date(award.issuedAt).toLocaleDateString('en-GB', {
                    dateStyle: 'long',
                    timeZone: 'Asia/Kolkata',
                  })}
            </p>
            <code>{award.id}</code>
            {!sample && <p>Verify at {location.host}/certificate</p>}
          </div>
          {sample && <b>SAMPLE</b>}
          {qr && (
            <img
              src={qr}
              alt={sample ? 'Scan for the sample verification screen' : 'Scan to verify this certificate'}
            />
          )}
        </div>
      </div>}
      {sample && (
        <a className="hub-link" href={url} target="_blank" rel="noreferrer">
          Try sample verification ↗
        </a>
      )}
      {!sample && (
        <>
        <button className="hub-action" disabled={!qr || (!!award.templateId && ready!==award.id)} onClick={() => window.print()}>
          <Printer size={17} />
          Print or save PDF
        </button>
        <a className="hub-link" target="_blank" rel="noreferrer" href={'https://www.linkedin.com/profile/add?'+new URLSearchParams({
          startTask:'CERTIFICATION_NAME',name:'ETIMS 2027 · Certificate of Participation',
          organizationName:'Netaji Subhas Institute of Technology, Bihta',certId:award.id,certUrl:url,
          issueYear:new Date(award.issuedAt).toLocaleDateString('en-US',{year:'numeric',timeZone:'Asia/Kolkata'}),
          issueMonth:new Date(award.issuedAt).toLocaleDateString('en-US',{month:'numeric',timeZone:'Asia/Kolkata'})
        })}>Add to LinkedIn ↗</a>
        </>
      )}
    </section>
  );
}
function Check({ id }: { id: string }) {
  const [result, setResult] = useState<AwardRecord | string>('Checking certificate…');
  useEffect(() => {
    const ctrl = new AbortController();
    fetch('/api/contact?resource=certificate&id=' + encodeURIComponent(id), {
      cache: 'no-store',
      signal: ctrl.signal,
    })
      .then(async (r) => {
        if (r.status === 404 || r.status === 400)
          return 'No active certificate matches this ID. Check the code or contact the secretariat.';
        if (!r.ok) throw Error();
        const data = await r.json();
        if (data.certificate?.id !== id) throw Error();
        return data.certificate;
      })
      .then((data) => {
        if (!ctrl.signal.aborted) setResult(data);
      })
      .catch(() => {
        if (!ctrl.signal.aborted) setResult('Verification unavailable. Please retry shortly.');
      });
    return () => ctrl.abort();
  }, [id]);
  return typeof result === 'string' ? (
    <p role="status">{result}</p>
  ) : (
    <>
      <p className="hub-ok" role="status">
        <ShieldCheck /> Verified participation certificate
      </p>
      <AwardSheet award={result} />
    </>
  );
}
export default function Certificate() {
  const { key } = useLocation();
  const [query, setQuery] = useSearchParams();
  const id = (query.get('id') || '').trim().toUpperCase();
  return (
    <div className="hub">
      <div className="hub-inner">
        <Link className="hub-link" to="/dashboard">
          ← My ETIMS
        </Link>
        <h1>Verify a certificate</h1>
        <p>Enter the certificate ID below or scan the QR on the printed certificate.</p>
        <form
          key={id}
          className="hub-search"
          onSubmit={(e) => {
            e.preventDefault();
            setQuery({ id: String(new FormData(e.currentTarget).get('id')).trim().toUpperCase() });
          }}
        >
          <input
            name="id"
            required
            aria-label="Certificate ID"
            defaultValue={id}
            placeholder="ET27-…"
            maxLength={50}
          />
          <button className="hub-action">Verify</button>
        </form>
        {id &&
          (/^ET27-[A-F0-9]{32}$/.test(id) ? (
            <Check key={key} id={id} />
          ) : (
            <p role="alert">Enter ET27- followed by 32 letters A–F or digits. Sample IDs are not valid.</p>
          ))}
      </div>
    </div>
  );
}
