import QRCode from 'qrcode';
import { CONVENOR } from './constants';

/**
 * Escapes untrusted user text before embedding into printable HTML templates.
 */
function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Generates a real, scannable ISO/IEC 18004 QR code SVG synchronously from the pass payload.
 */
function buildVerificationQrSvg(payload: string): string {
  const qr = QRCode.create(payload, { errorCorrectionLevel: 'M' });
  const { size, data } = qr.modules;
  const quiet = 2;
  const total = size + quiet * 2;
  const rects: string[] = [];

  for (let r = 0; r < size; r += 1) {
    for (let c = 0; c < size; c += 1) {
      if (data[r * size + c]) {
        rects.push(`<rect x="${c + quiet}" y="${r + quiet}" width="1" height="1" fill="#1C1917" />`);
      }
    }
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}" width="108" height="108" shape-rendering="crispEdges" role="img" aria-label="Scannable Verification QR Code"><rect width="${total}" height="${total}" fill="#FFFFFF" rx="1.5" />${rects.join('')}</svg>`;
}

function openOrDownloadPass(html: string, downloadFilename: string): void {
  const win = window.open('', '_blank', 'width=840,height=740');
  if (win) {
    win.document.open();
    win.document.write(html);
    win.document.close();
    win.focus();
    setTimeout(() => {
      win.print();
    }, 350);
    return;
  }

  // Popup-blocker fallback: download self-contained printable HTML slip
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = downloadFilename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function renderPassDocument(opts: {
  title: string;
  badge: string;
  refLabel: string;
  refId: string;
  qrPayload: string;
  status: string;
  rows: Array<[string, string]>;
  footerNote: string;
}): string {
  const rowsHtml = opts.rows
    .map(
      ([label, val]) =>
        `<tr><th>${escapeHtml(label)}</th><td>${escapeHtml(val)}</td></tr>`
    )
    .join('');

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(opts.title)} — ${escapeHtml(opts.refId)}</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: "Segoe UI", Inter, sans-serif; background: #FAF8F5; color: #1C1917; padding: 28px; }
    .card { max-width: 720px; margin: 0 auto; background: #fff; border: 2px solid #BF982E; border-radius: 18px; overflow: hidden; box-shadow: 0 10px 30px rgba(0,0,0,0.08); }
    .hdr { background: linear-gradient(135deg, #5C1324, #7B1123); color: #fff; padding: 22px 26px; display: flex; justify-content: space-between; align-items: center; gap: 16px; border-bottom: 3px solid #BF982E; }
    .hdr small { display: block; font-size: 10.5px; letter-spacing: 0.08em; text-transform: uppercase; color: #F3D993; font-weight: 700; margin-bottom: 4px; }
    .hdr h1 { font-family: Georgia, serif; font-size: 20px; font-weight: 800; }
    .hdr p { font-size: 12px; opacity: 0.88; margin-top: 3px; }
    .pill { background: rgba(243,217,147,0.18); border: 1px solid #BF982E; color: #F3D993; padding: 5px 12px; border-radius: 999px; font-size: 11px; font-weight: 700; white-space: nowrap; }
    .body { padding: 24px 26px; }
    .ref-strip { display: flex; justify-content: space-between; align-items: center; gap: 16px; background: #FAF8F5; border: 1px solid #E7E0D6; border-radius: 12px; padding: 14px 18px; margin-bottom: 18px; }
    .ref-strip small { font-size: 10px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: #7B1123; display: block; }
    .ref-id { font-family: Consolas, monospace; font-size: 21px; font-weight: 900; color: #1C1917; margin-top: 2px; }
    .status { display: inline-block; margin-top: 6px; font-size: 11px; font-weight: 700; background: #ECFDF5; color: #065F46; border: 1px solid #A7F3D0; padding: 2px 10px; border-radius: 999px; }
    table { width: 100%; border-collapse: collapse; font-size: 13px; margin-bottom: 18px; }
    th, td { text-align: left; padding: 9px 10px; border-bottom: 1px solid #E7E0D6; vertical-align: top; }
    th { width: 190px; color: #57534E; font-weight: 600; font-size: 12px; text-transform: uppercase; letter-spacing: 0.04em; }
    td { color: #1C1917; font-weight: 600; }
    .ftr { background: #FAF8F5; border-top: 1px solid #E7E0D6; padding: 14px 26px; font-size: 11.5px; color: #57534E; display: flex; justify-content: space-between; flex-wrap: wrap; gap: 8px; }
    .actions { text-align: center; margin-top: 18px; }
    .btn { background: #7B1123; color: #fff; border: none; padding: 10px 20px; border-radius: 10px; font-weight: 700; font-size: 13px; cursor: pointer; }
    @page { size: A4; margin: 0; }
    @media print { body { background: #fff; padding: 12mm; } .card { box-shadow: none; } .actions { display: none; } }
  </style>
</head>
<body>
  <div class="card">
    <div class="hdr">
      <div>
        <small>ETIMS 2027 &bull; Netaji Subhas Institute of Technology (NSIT), Bihta</small>
        <h1>${escapeHtml(opts.title)}</h1>
        <p>23–24 July 2027 &bull; Physical Summit &bull; Amhara, Bihta, Patna, Bihar</p>
      </div>
      <span class="pill">${escapeHtml(opts.badge)}</span>
    </div>
    <div class="body">
      <div class="ref-strip">
        <div>
          <small>${escapeHtml(opts.refLabel)}</small>
          <div class="ref-id">${escapeHtml(opts.refId)}</div>
          <span class="status">${escapeHtml(opts.status)}</span>
        </div>
        <div style="text-align:center;">
          ${buildVerificationQrSvg(opts.qrPayload)}
          <div style="font-size:9px; color:#57534E; font-family:monospace; margin-top:2px;">SCAN TO VERIFY</div>
        </div>
      </div>
      <table>${rowsHtml}</table>
      <p style="font-size:12px; color:#57534E; line-height:1.5;">${escapeHtml(opts.footerNote)}</p>
    </div>
    <div class="ftr">
      <span>Convenor: ${escapeHtml(CONVENOR.name)} (${escapeHtml(CONVENOR.email)})</span>
      <span>Phone: ${escapeHtml(CONVENOR.phone)}</span>
    </div>
  </div>
  <div class="actions">
    <button class="btn" onclick="window.print()">Print / Save as PDF</button>
  </div>
</body>
</html>`;
}

export function printSubmissionPass(record: {
  trackingId: string;
  authorName: string;
  email: string;
  phone: string;
  institution: string;
  trackTitle: string;
  paperTitle: string;
  fileName: string;
  fileSize: string;
  submittedAt: string;
}): void {
  const html = renderPassDocument({
    title: 'Official Manuscript Submission Slip',
    badge: 'DOUBLE-BLIND REVIEW',
    refLabel: 'Manuscript Tracking ID',
    refId: record.trackingId,
    qrPayload: `ETIMS 2027 | ID: ${record.trackingId} | Track: ${record.trackTitle} | Author: ${record.authorName} | Title: ${record.paperTitle.slice(0, 120)} | NSIT Bihta`,
    status: 'SUBMITTED & QUEUED FOR TPC SCREENING',
    rows: [
      ['Manuscript Title', record.paperTitle],
      ['Target Track', record.trackTitle],
      ['Corresponding Author', record.authorName],
      ['Author Email', record.email],
      ['Phone / WhatsApp', record.phone],
      ['Affiliation', record.institution],
      ['Attached File', `${record.fileName} (${record.fileSize})`],
      ['Submitted Date', `${record.submittedAt} (IST)`],
    ],
    footerNote:
      'Make sure to bring a printed copy of this slip to the conference. Quote your Manuscript Tracking ID in all correspondence with the Technical Program Committee. Peer review evaluations and acceptance letters are issued strictly per official conference milestones.',
  });
  openOrDownloadPass(html, `${record.trackingId}_Submission_Pass.html`);
}

export function printDelegatePass(record: {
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
  utrVerified?: boolean;
  registeredAt: string;
}): void {
  const html = renderPassDocument({
    title: 'Official Delegate Conference Pass',
    badge: record.badge,
    refLabel: 'Delegate Pass ID',
    refId: record.delegateId,
    qrPayload: `${typeof window !== 'undefined' ? window.location.origin : 'https://etims--2027.vercel.app'}/verify?id=${encodeURIComponent(record.delegateId)}`,
    status: record.utrVerified
      ? record.paymentMode?.toLowerCase().includes('desk')
        ? 'DESK PAID & VERIFIED • CONFIRMED DELEGATE PASS'
        : 'UTR VERIFIED • CONFIRMED DELEGATE PASS'
      : record.paymentMode?.toLowerCase().includes('desk')
      ? 'PROVISIONAL SEAT • PAY AT NSIT REGISTRATION DESK'
      : 'PROVISIONAL SEAT CONFIRMED',
    rows: [
      ['Delegate Name', record.fullName],
      ['Institution / Org', record.institution],
      ['Category Tier', `${record.category} (${record.badge})`],
      ['Registration Tariff', `${record.feeAmount} (INR)`],
      ['Participation Role', record.presentationType],
      ['Email', record.email],
      ['Contact Phone', record.phone || 'Not Provided'],
      ['Payment Verification', record.paymentMode],
      ...(record.utrNumber ? [['UTR / Transaction Ref', record.utrNumber] as [string, string]] : []),
      ['Issued Timestamp', record.registeredAt],
    ],
    footerNote:
      'Make sure to bring a printed copy of this slip to the conference. Present this pass at the NSIT Registration Desk on 23–24 July 2027 to collect your ETIMS 2027 conference kit, badge, and lunch vouchers.',
  });
  openOrDownloadPass(html, `${record.delegateId}_Delegate_Pass.html`);
}

export function amountWords(value:string):string {
  const text=String(value||'').replace(/₹|INR|Rs\.?|[\s,]/gi,'');
  if(!/^\d{1,9}(\.\d{1,2})?$/.test(text))return 'Amount unavailable';
  const small='Zero One Two Three Four Five Six Seven Eight Nine Ten Eleven Twelve Thirteen Fourteen Fifteen Sixteen Seventeen Eighteen Nineteen'.split(' ');
  const tens='- - Twenty Thirty Forty Fifty Sixty Seventy Eighty Ninety'.split(' ');
  function say(n:number):string {
    if(n<20)return small[n];
    for(const [unit,name] of [[10000000,'Crore'],[100000,'Lakh'],[1000,'Thousand'],[100,'Hundred']] as const){
      if(n>=unit)return say(Math.floor(n/unit))+' '+name+(n%unit?' '+say(n%unit):'');
    }
    return tens[Math.floor(n/10)]+(n%10?' '+small[n%10]:'');
  }
  const cents=Math.round(Number(text)*100);
  return say(Math.floor(cents/100))+' Rupees'+(cents%100?' and '+say(cents%100)+' Paise':'')+' Only';
}


export function printFeeReceipt(record: {
  delegateId: string;
  fullName: string;
  email: string;
  phone?: string;
  institution: string;
  category: string;
  badge?: string;
  feeAmount: string;
  presentationType?: string;
  paymentMode?: string;
  utrNumber?: string;
  utrVerified?: boolean;
  utrVerifiedAt?: string;
  registeredAt: string;
}): void {
  const paid = Boolean(record.utrVerified);
  const desk = /desk|cash/i.test(record.paymentMode||'');
  const receiptNo = `RCPT-${record.delegateId.replace(/^ETIMS27-/, '')}`;
  const html = renderPassDocument({
    title: paid ? (desk ? 'Official Cash Payment Receipt' : 'Official Registration Fee Receipt')
      : desk ? 'Registration Acknowledgement' : 'Provisional Payment Acknowledgement',
    badge: record.utrVerified ? 'PAYMENT VERIFIED' : 'PAYMENT NOT VERIFIED',
    refLabel: paid ? 'Receipt / Delegate ID' : 'Delegate ID',
    refId: paid ? `${receiptNo} • ${record.delegateId}` : record.delegateId,
    qrPayload: `${typeof window !== 'undefined' ? window.location.origin : 'https://etims--2027.vercel.app'}/verify?id=${encodeURIComponent(record.delegateId)}`,
    status: record.utrVerified
      ? `PAYMENT VERIFIED${record.utrVerifiedAt ? ` (${record.utrVerifiedAt})` : ''}`
      : record.paymentMode?.toLowerCase().includes('desk')
      ? 'DESK PAYMENT PENDING (PAY AT REGISTRATION DESK)'
      : 'PENDING FINANCE UTR VERIFICATION',
    rows: [
      [paid ? 'Received From' : 'Delegate', record.fullName],
      ['Institution / Affiliation', record.institution || 'Not Provided'],
      ['Delegate Category', record.badge ? `${record.category} (${record.badge})` : record.category],
      [paid ? 'Amount Paid (INR)' : 'Registration Fee (INR)', record.feeAmount],
      ['Amount in words', amountWords(record.feeAmount)],
      ['Payment Mode', record.paymentMode || 'Online / Conference Desk'],
      ...(record.utrNumber ? [['UTR / Transaction Reference', record.utrNumber] as [string, string]] : []),
      ['Verification Status', record.utrVerified ? 'Verified by ETIMS Finance Desk' : 'Pending Verification (24–48 hrs)'],
      ['Participation Role', record.presentationType || 'Conference Delegate'],
      ['Registered Email', record.email],
      [paid?'Verification Date (IST)':'Registration Date (IST)',paid?(record.utrVerifiedAt||'Date unavailable'):record.registeredAt],
    ],
    footerNote: !paid ? 'This acknowledgement does not confirm payment and is not valid for reimbursement.' :
      'This computer-generated receipt is issued by the ETIMS 2027 Conference Secretariat, Netaji Subhas Institute of Technology (NSIT), Amhara, Bihta, Patna for institutional reimbursement and record purposes.',
  });
  openOrDownloadPass(html, `${record.delegateId}_${paid?"Fee_Receipt":"Acknowledgement"}.html`);
}
