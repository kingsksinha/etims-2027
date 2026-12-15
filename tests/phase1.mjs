import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import { createHmac } from 'node:crypto';
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { stripTypeScriptTypes } from 'node:module';
import { mkdtempSync, readFileSync, writeFileSync, rmSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve, join } from 'node:path';

const temp = mkdtempSync(join(tmpdir(), 'etims-test-'));
process.on('exit', () => rmSync(temp, { recursive: true, force: true }));
for (const name of readdirSync('api').filter((n) => n.endsWith('.ts'))) {
  assert.deepEqual(readFileSync('api/' + name), readFileSync('client/api/' + name));
}
for (const file of [
  'api/contact.ts',
  'api/otp.ts',
  'api/registrations.ts',
  resolve(process.argv[2] || '../etims-2027-admin', 'api/delegates.ts'),
  resolve(process.argv[2] || '../etims-2027-admin', 'api/_utils.ts'),
]) {
  const js = stripTypeScriptTypes(readFileSync(file, 'utf8'));
  writeFileSync(join(temp, file.split(/[\\/]/).pop().replace('.ts', '.js')), js);
}
writeFileSync(join(temp, 'package.json'), '{"type":"module"}');
const db = spawn(process.env.PYTHON || 'python', ['tests/mock_redis.py'], {
  env: { ...process.env, PYTHONUTF8: '1' },
  stdio: ['pipe', 'pipe', 'inherit'],
});
const queue = [];
createInterface({ input: db.stdout }).on('line', (l) => {
  const d = JSON.parse(l);
  if (d.error) console.error(d.error);
  queue.shift()(d);
});
const cmd = (...args) =>
  new Promise((resolve) => {
    queue.push(resolve);
    db.stdin.write(JSON.stringify(args) + '\n');
  });
let fail = false;
global.fetch = async (url, init) => {
  if (!url.startsWith('http://mock/')) throw Error('external request blocked');
  if(url==='http://mock/pipeline')return Response.json(await Promise.all(JSON.parse(init.body).map(args=>cmd(...args))));
  if (url.startsWith('http://mock/set/')) {
    const u = new URL(url);
    const args = ['SET', decodeURIComponent(u.pathname.slice(5)), init.body];
    if (u.searchParams.has('EX')) args.push('EX', u.searchParams.get('EX'));
    return Response.json(await cmd(...args));
  }
  const args =
    url === 'http://mock/' ? JSON.parse(init.body) : url.slice(12).split('/').map(decodeURIComponent);
  if (fail && args[0] === 'EVAL') {
    fail = false;
    return Response.json({ error: 'test' });
  }
  return Response.json(await cmd(...args));
};
Object.assign(process.env, { KV_REST_API_URL: 'http://mock', KV_REST_API_TOKEN: 'mock', OTP_PEPPER: 'test' });
const { default: contact } = await import(pathToFileURL(join(temp, 'contact.js')));
const { default: legacy } = await import(pathToFileURL(join(temp, 'registrations.js')));
writeFileSync(
  join(temp, '_delegateMail.js'),
  'export async function sendDelegateReceiptEmail(){return {ok:true}} export async function sendCertificateEmail(d){globalThis.notices.push(d.certificate.id);return {ok:d.delegateId!=="another"}}',
);
const { default: finance } = await import(pathToFileURL(join(temp, 'delegates.js')));
const admin = await import(pathToFileURL(join(temp, '_utils.js')));
const delegates = 'etims2027:delegates',
  papers = 'etims2027:submissions',
  cms = 'etims2027:site_config';
const set = (key, obj) => cmd('SET', key, JSON.stringify(obj));
const get = async (key) => JSON.parse((await cmd('GET', key)).result);
let n = 0;
async function post(body, resource = 'registrations', handler = contact) {
  const res = {
    status(code) {
      this.code = code;
      return this;
    },
    json(data) {
      this.data = data;
    },
    headers: {},
    setHeader(name, value) {
      this.headers[name.toLowerCase()] = value;
    },
  };
  await handler(
    { method: 'POST', headers: { 'x-forwarded-for': 'test' + ++n }, query: { resource }, body },
    res,
  );
  assert.match(res.headers['cache-control'], /no-store/);
  return res;
}
const adminHeaders = {};
admin.setAdminCors(
  { headers: {} },
  {
    setHeader(key, value) {
      adminHeaders[key] = value;
    },
  },
);
assert.equal(adminHeaders['Cache-Control'], 'private, no-store');
assert.equal(adminHeaders.Vary, 'Origin');
const otp = (email) => 'etims2027:otp:' + email;
async function form(id) {
  const email = id + '@example.test',
    verifiedAt = new Date().toISOString();
  await set(otp(email), { verified: true, verifiedAt });
  return {
    email,
    verifiedEmail: email,
    emailVerificationToken: createHmac('sha256', 'test')
      .update(email + verifiedAt)
      .digest('hex'),
    category: 'UG Students',
    badge: 'bad',
    feeAmount: '₹ 800',
    paymentMode: 'UPI QR Transfer',
    payerName: 'tester',
    utrNumber: String(id).padStart(12, '0'),
    phone: '1234567890',
    fullName: 'Test',
    institution: 'ABC',
    delegateId: 'ignored',
    photoDataUrl: 'data:image/png;base64,AAAA',
    paymentProofMimeType: 'image/png',
    paymentProofData: 'AAAA',
  };
}
try {
  const seed = Array.from({ length: 500 }, (_, i) => ({ delegateId: 'old' + i, legacy: [1, 2] }));
  await set(delegates, seed);
  await set(cms, { feeTierMode: 'early' });
  const b = await form(1);
  for (const [patch, status] of [
    [{ feeAmount: '₹ 1' }, 409],
    [{ payerName: '' }, 400],
    [{ paymentMode: 'Unknown' }, 400],
    [{ utrNumber: '' }, 400],
    [{ photoDataUrl: 'bad' }, 400],
    [{ paymentProofData: '?' }, 400],
    [{ paymentMode: 'Institutional NEFT / RTGS', paymentProofData: '' }, 400],
  ]) {
    assert.equal((await post({ ...b, ...patch })).code, status);
  }
  assert.ok(await get(otp(b.email)));
  fail = true;
  const log = console.error;
  try {
    console.error = () => {};
    assert.equal((await post(b)).code, 500);
  } finally {
    console.error = log;
  }
  assert.ok(await get(otp(b.email)));
  assert.deepEqual(await get(delegates), seed);
  const r = await post(b, 'registrations', legacy);
  assert.equal(r.code, 201, JSON.stringify(r.data));
  const id = r.data.delegate.delegateId;
  assert.match(id, /^ETIMS27-UND-[0-9]{4}$/);
  assert.equal(await get(otp(b.email)), null);
  assert.ok(await get('etims2027:delegate_photo:' + id));
  assert.ok(await get('etims2027:payment_proof:' + id));
  assert.equal((await post({ ...b, delegateId: 'new' })).data.delegate.delegateId, id);
  assert.deepEqual((await get(delegates)).slice(1), seed);
  const forms = await Promise.all([2, 3, 4, 5].map(form));
  forms[1].utrNumber = forms[0].utrNumber;
  const results = await Promise.all([
    ...forms.map((f) => post(f)),
    admin.patchKvItem(delegates, 'delegateId', id, { utrVerified: true }),
    admin.patchKvItem(delegates, 'delegateId', id, { checkedInDay1: true }),
  ]);
  assert.deepEqual(
    results
      .slice(0, 4)
      .map((x) => x.code)
      .sort(),
    [201, 201, 201, 409],
  );
  assert.ok(await get(otp(forms[results.findIndex((x) => x.code === 409)].email)));
  const all = await get(delegates);
  assert.equal(all.length, 504);
  const match = all.find((x) => x.delegateId === id);
  assert.ok(match.utrVerified && match.checkedInDay1);
  await set(
    papers,
    seed.map((x) => ({ trackingId: x.delegateId })),
  );
  const paper = {
    ...(await form(1)),
    delegateId: id,
    trackingId: id,
    authorName: 'Test',
    paperTitle: 'Test',
    coAuthors:[' Test Coauthor '],
    abstract: 'word '.repeat(151),
    fileData: 'AAAA'.repeat(30),
  };
  assert.equal((await post({ ...paper, fileData: '' }, 'submissions')).code, 400);
  assert.ok(await get(otp(b.email)));
  assert.equal((await post({...paper,coAuthors:['']}, 'submissions')).code, 400);
  assert.equal((await post(paper, 'submissions')).code, 201);
  assert.deepEqual((await get(papers)).find(row=>row.trackingId===id).coAuthors,['Test Coauthor']);
  assert.equal((await post(paper, 'submissions')).code, 200);
  assert.equal((await get(papers)).length, 501);
  assert.ok(await get('etims2027:file:' + id));
  await admin.deleteKvItem(papers, 'trackingId', id);
  assert.equal(await get('etims2027:file:' + id), null);
  await set(cms, { feeTierMode: 'regular', categories: [{}, {}, {}, { regularFee: 1250 }] });
  const desk = {
    ...(await form(8)),
    paymentMode: 'Payment at NSIT Registration Desk',
    utrNumber: '',
    payerName: '',
  };
  assert.equal((await post(desk)).code, 409);
  assert.equal((await post({ ...desk, feeAmount: '₹ 1,250' })).code, 201);
  await set(cms, { registrationMode: 'paused' });
  const neft = { ...(await form(10)), paymentMode: 'Institutional NEFT / RTGS' };
  assert.equal((await post(neft)).code, 403);
  assert.ok(await get(otp(neft.email)));
  await set(cms, { feeTierMode: 'auto', earlyDeadline: '20 June 2099' });
  const repeated = await Promise.all([post(neft), post(neft)]);
  assert.deepEqual(repeated.map((x) => x.code).sort(), [200, 201]);
  assert.equal(repeated[0].data.delegate.delegateId, repeated[1].data.delegate.delegateId);
  assert.equal((await get(delegates)).filter((row) => row.email === neft.email).length, 1);
  const pass = repeated[0].data.delegate.delegateId;
  const change = (body, permission = 'delegates', method = 'PATCH') =>
    post({ delegateId: pass, ...body }, '', (req, res) => {
      req.method = method;
      req.headers.cookie =
        admin.COOKIE_NAME +
        '=' +
        admin.signJwt({
          email: 'finance@example.test',
          name: 'Finance',
          role: 'faculty',
          permissions: [permission],
        });
      return finance(req, res);
    });
  assert.equal((await change({ utrVerified: true }, 'checkin')).code, 403);
  assert.equal((await change({ rejectReason: 'Unreadable reference' })).code, 200);
  assert.equal((await change({ utrVerified: true })).code, 409);
  const replacement = {
    action: 'resubmit_proof',
    delegateId: pass,
    token: (await form(10)).emailVerificationToken,
    utrNumber: 'ABCDE1234567',
    payerName: 'Test',
    fileData: 'BBBB',
    fileMimeType: 'image/png',
    paymentVersion: 1,
  };
  const submitProof = (body) => post(body, 'delegate-prefill');
  assert.equal((await submitProof({ ...replacement, token: 'bad' })).code, 403);
  assert.equal((await submitProof({ ...replacement, utrNumber: b.utrNumber })).code, 409);
  assert.equal((await submitProof(replacement)).code, 200);
  assert.equal((await submitProof(replacement)).code, 200);
  assert.equal((await get('etims2027:payment_proof:' + pass + ':revision:1')).fileData, 'AAAA');
  assert.equal((await get('etims2027:payment_proof:' + pass)).fileData, 'BBBB');
  assert.equal((await change({ utrVerified: true, paymentVersion: 1 })).code, 409);
  const paid = await change({ utrVerified: true, paymentVersion: 2 });
  assert.equal(paid.code, 200);
  assert.ok(paid.data.delegate.verifiedAtIso);
  assert.equal((await change({ action: 'email_pass' }, 'delegates', 'POST')).code, 200);
  globalThis.notices = [];
  const issuance = (action, expectedId = '', template) =>
    post(
      { action, template, delegateId: pass, expectedId, registeredAt: paid.data.delegate.registeredAt },
      '',
      (req, res) => {
        req.headers.cookie =
          admin.COOKIE_NAME + '=' + admin.signJwt({ email: 'admin@example.test', isSuperAdmin: true });
        return finance(req, res);
      },
    );
  const verifyCert = (id) =>
    post({}, 'certificate', (req, res) => {
      req.method = 'GET';
      req.query.id = id;
      return contact(req, res);
    });
  assert.equal((await change({ action: 'issue_certificate' }, 'delegates', 'POST')).code, 403);
  assert.equal((await change({ checkedInDay1: false }, 'checkin')).code, 200);
  assert.equal((await issuance('issue_certificate')).code,409);
  await set(papers,[{trackingId:pass,email:paid.data.delegate.email,paperTitle:'Test',coAuthors:['Sample']}]);
  const issued = await Promise.all([issuance('issue_certificate'), issuance('issue_certificate')]);
  assert.deepEqual(issued.map((r) => r.code).sort(), [200, 409]);
  const cert = issued.find((r) => r.code === 200).data.delegate.certificate;
  assert.match(cert.id, /^ET27-[A-F0-9]{32}$/);
  const verified = await verifyCert(cert.id);
  assert.equal(verified.code, 200);
  assert.deepEqual(Object.keys(verified.data.certificate).sort(), [
    'fullName',
    'id',
    'institution',
    'issuedAt',
  ]);
  assert.equal((await verifyCert('SAMPLE-ONLY')).code, 400);
  const address = paid.data.delegate.email;
  const dashboard = (body) => post({ purpose: 'dashboard', email: address, ...body }, 'delegate-prefill');
  const extra=['ETIMS27-FAC-9123','ETIMS27-FAC-9124'];
  await set(delegates,[...await get(delegates),...extra.map(delegateId=>({delegateId,email:address,fullName:'Test'}))]);
  const portrait = 'data:image/png;base64,iVBORw0KGgo=';
  await set('etims2027:delegate_photo:'+extra[0], {photoDataUrl:portrait});
  const before = await get(otp(address));
  const sent = await dashboard({ action: 'send_otp' });
  assert.equal(sent.code, 200, JSON.stringify(sent.data));
  const login = { action: 'verify_otp', otp: sent.data.demoOtp };
  const dash = await dashboard(login);
  assert.equal(dash.code, 200, JSON.stringify(dash.data));
  assert.ok(!dash.data.verificationToken);
  assert.equal(dash.data.delegates.find(d=>d.delegateId===extra[0]).photoDataUrl,portrait);
  assert.equal(dash.data.delegates.find(d=>d.delegateId===extra[1]).photoDataUrl,undefined);
  const stayToken=dash.data.delegates.find(d=>d.delegateId===pass).stayGrant;
  const stay=(requested,delegateId=pass,token=stayToken)=>post({delegateId,email:address,token,requested},'accommodation');
  const original=await get(delegates);
  assert.equal((await stay('yes')).code,400);
  assert.equal((await stay(true,extra[0])).code,403);
  assert.equal((await stay(true,pass,'stay_'+'0'.repeat(64))).code,403);
  assert.deepEqual(await get(delegates),original);
  for(const requested of [true,false]){
    const response=await stay(requested);
    assert.equal(response.code,200,JSON.stringify(response.data));
    assert.equal(response.data.requested,requested);
    assert.deepEqual(await get(delegates),original.map(d=>d.delegateId===pass?{...d,accommodationRequested:requested}:d));
  }
  console.log('PASS accommodation updates, unrelated fields preserved and pass isolation');
  const grantFor=id=>dash.data.delegates.find(d=>d.delegateId===id).submissionGrant;
  assert.equal(grantFor(pass),undefined);
  assert.ok(grantFor(extra[0]));
  const direct={...paper,email:address,verifiedEmail:address,emailVerificationToken:grantFor(extra[0]),delegateId:extra[0],trackingId:extra[0]};
  assert.equal((await post({...direct,delegateId:extra[1],trackingId:extra[1]},'submissions')).code,403);
  assert.equal((await post(direct,'submissions')).code,201);
  assert.equal((await post(direct,'submissions')).code,200);
  assert.equal((await post({...direct,paperTitle:'Another'},'submissions')).code,409);
  console.log('PASS dashboard submission, per-pass authorization, retries and duplicate protection');
  assert.ok(dash.data.delegates.every((d) => d.email === address));
  assert.equal(dash.data.delegates.find((d) => d.delegateId === pass).certificate.id, cert.id);
  assert.deepEqual(await get(otp(address)), before);
  assert.equal((await dashboard(login)).code, 400);
  assert.equal((await issuance('revoke_certificate', cert.id)).code, 200);
  assert.equal((await verifyCert(cert.id)).code, 404);
  assert.deepEqual(globalThis.notices,[cert.id]);
  const artwork = {image:'data:image/jpeg;base64,/9j/AAAA',x:85,y:42,bottom:18,color:'#581227'};
  assert.equal((await change({action:'save_template',template:artwork},'delegates','POST')).code,403);
  assert.equal((await issuance('save_template','',{...artwork,x:125})).code,400);
  assert.equal((await issuance('save_template','',artwork)).code,200);
  const renewed = await issuance('issue_certificate', cert.id);
  assert.equal(renewed.code, 200);
  const version=renewed.data.delegate.certificate.templateId;
  assert.match(version,/^[a-f0-9]{32}$/);
  assert.equal((await issuance('save_template','',null)).code,200);
  assert.equal((await verifyCert(renewed.data.delegate.certificate.id)).data.certificate.templateId,version);
  const saved=await post({},'certificate-template',(req,res)=>{
    req.method='GET';
    req.query.id=version;
    return contact(req,res);
  });
  assert.deepEqual(saved.data.template,artwork);
  assert.notEqual(renewed.data.delegate.certificate.id, cert.id);
  assert.equal((await verifyCert(cert.id)).code, 404);
  assert.equal((await change({ checkedInDay1: false }, 'checkin')).code, 200);
  assert.equal((await verifyCert(renewed.data.delegate.certificate.id)).code, 200);
  assert.equal((await change({action:'issue_certificates'},'delegates','POST')).code,403);
  const fixture = ['ok','unpaid','missing','revoked','wrong','another'].map(delegateId=>({
    delegateId,email:address,fullName:'Example',utrVerified:delegateId!=='unpaid',
    ...(delegateId==='revoked'?{certificate:{id:'OLD',revokedAt:'2027'}}:{})
  }));
  await set(delegates,[renewed.data.delegate,...fixture]);
  await set(papers,[pass,'ok','unpaid','revoked','wrong','another'].map(trackingId=>({
    trackingId,email:trackingId==='wrong'?'other@example.test':address
  })));
  const batches=await Promise.all([issuance('issue_certificates'),issuance('issue_certificates')]);
  assert.deepEqual(batches.map(r=>r.data.issued).sort(),[0,2]);
  assert.equal(globalThis.notices.length,4);
  assert.equal(new Set(globalThis.notices).size,4);
  assert.equal(batches.reduce((n,r)=>n+r.data.failed,0),1);
  assert.equal(batches.reduce((n,r)=>n+r.data.sent,0),1);
  const finalRows=await get(delegates);
  assert.deepEqual(finalRows[0],renewed.data.delegate);
  assert.deepEqual(finalRows.slice(2,6),fixture.slice(1,5));
  assert.ok(finalRows[1].certificate.id!==finalRows[6].certificate.id);
  await set(cms,{feeTierMode:'early'});
  const observer={...(await form(555)),category:'Non-presenting Co-author / Attendee',feeAmount:'₹ 500',presentationType:'Presenting Author (Oral / Poster)'};
  const response=await post(observer);
  assert.ok([200,201].includes(response.code));
  assert.equal((await get(delegates)).find(d=>d.email===observer.email).presentationType,'Attendee Observer');
  console.log('PASS attendee-only registration');
  console.log('PASS bulk eligibility, skipped revocations, duplicate clicks and no attendance requirement');
  console.log(
    'PASS dashboard access, isolated OTP, certificate permissions, concurrent issue, revoke, reissue and attendance',
  );

  const history = (await get(delegates)).find((d) => d.delegateId === pass).paymentHistory;
  assert.deepEqual(
    history.map((h) => h.action),
    ['Correction requested', 'Proof resubmitted', 'Verified', 'Receipt reissued'],
  );
  console.log(
    'PASS finance permissions, replacement, archival, stale writes, verification and reissue history',
  );
  console.log('PASS validation, retry, OTP, CMS, 501+, file writes, races, deletion');
} finally {
  db.stdin.end();
}
