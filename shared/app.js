// 모든 화면이 함께 쓰는 기능: 연결, 로그인, 저장, 글자 세기, 소개장 모양
import { firebaseConfig } from '../config.js';
import { initializeApp } from '../lib/firebase-app.js';
import * as A from '../lib/firebase-auth.js';
import * as F from '../lib/firebase-firestore.js';
export { A, F, firebaseConfig, initializeApp };

export const VERSION = 8;
export const ready = !!firebaseConfig.apiKey;
export const $ = (s, r = document) => r.querySelector(s);
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

let app, auth, db;
if (ready) {
  // 관리자 화면은 로그인을 따로 기억해서, 한 컴퓨터에서 학생 화면과 섞이지 않아요
  app = initializeApp(firebaseConfig, location.pathname.includes('/admin/') ? 'admin' : '[DEFAULT]');
  auth = A.getAuth(app);
  db = F.initializeFirestore(app, { experimentalAutoDetectLongPolling: true });
}
export { auth, db };

/* ---------- 저장 위치 ---------- */
export const at = {
  now: () => F.doc(db, 'settings/now'),
  admin: () => F.doc(db, 'settings/admin'),
  year: y => F.doc(db, `years/${y}`),
  roster: y => F.collection(db, `years/${y}/roster`),
  person: (y, k) => F.doc(db, `years/${y}/roster/${k}`),
  slots: y => F.collection(db, `years/${y}/slots`),
  slot: (y, k) => F.doc(db, `years/${y}/slots/${k}`),       // 번호마다 비번을 만들었는지만 적어 둠. 이름은 없음
  answers: y => F.collection(db, `years/${y}/answers`),
  answer: (y, k, q) => F.doc(db, `years/${y}/answers/${k}_${q}`),
  shared: y => F.doc(db, `years/${y}/shared/all`),
  picks: y => F.doc(db, `years/${y}/private/picks`),
  intro: y => F.doc(db, `intros/${y}`),
  spell: (y, k) => F.doc(db, `years/${y}/spelling/${k}`)     // 맞춤법 앱(bokspelling)의 기록. 학생을 뺄 때만 씀
};

/* ---------- 학년, 반, 번호 ---------- */
export const cleanName = n => String(n || '').normalize('NFC').replace(/\s+/g, '');
// 학생 열쇠: 0 열다섯 개 + 학년 1자리 + 반 2자리 + 번호 2자리. 규칙(firestore.rules)의 seatKey와 같아야 함
export const keyOf = (g, c, n) => '0'.repeat(15) + g + String(c).padStart(2, '0') + String(n).padStart(2, '0');
export const clsOf = p => `${p.g}-${p.c}`, clsName = k => k ? k.replace('-', '학년 ') + '반' : '전체';
export const seatOrder = (a, b) => a.g - b.g || a.c - b.c || a.n - b.n;
// 선생님 화면에서 볼 반. 등록한 반이 하나면 그 반, 여럿이면 고른 반을 기억함
export function classView(all) {
  const list = [...new Set([...all].sort(seatOrder).map(clsOf))], saved = local.get('cls'), cur = list.length === 1 ? list[0] : list.includes(saved) ? saved : '';
  return { list, cur, roster: all.filter(p => !cur || clsOf(p) === cur).sort(seatOrder), html: list.length > 1 ? `<select data-cls aria-label="볼 반"><option value="">전체 반</option>${list.map(k => `<option value="${k}" ${k === cur ? 'selected' : ''}>${clsName(k)}</option>`).join('')}</select>` : '' };
}
export const onClass = (box, fn) => { const s = $('[data-cls]', box); if (s) s.onchange = () => { local.set('cls', s.value); fn(); }; };
export const mailOf = (key, y, gen) => `${key}-${y}-${gen}@bokclass.app`;
export const passOf = pin => `${pin}-bokclass`;
export function me() {                       // 지금 로그인한 학생
  const m = /^([0-9a-f]{20})-(\d{4})-(\d+)@bokclass\.app$/.exec(auth?.currentUser?.email || '');
  return m && { key: m[1], year: m[2], gen: +m[3] };
}
export const whenAuth = () => new Promise(r => { const off = A.onAuthStateChanged(auth, u => { off(); r(u); }); });

/* ---------- 기기에 임시 저장 ---------- */
export const local = {
  get(k) { try { return localStorage.getItem('bokclass:' + k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem('bokclass:' + k, v); } catch { /* 저장 공간을 못 쓰는 기기 */ } },
  del(k) { try { localStorage.removeItem('bokclass:' + k); } catch { /* 위와 같음 */ } }
};

/* ---------- 2줄 기준 글자 수: 띄어쓰기, 되풀이한 글자, 한글 낱자는 빼고 셈 ---------- */
const squeeze = s => s.replace(/\s/g, '').replace(/[ㄱ-ㅎㅏ-ㅣ]/g, '').replace(/(.{1,12}?)\1{2,}/gu, '$1');
export const countText = text => [...squeeze(String(text || ''))].length;

/* ---------- 안내 ---------- */
export function toast(msg, bad) {
  let t = $('#toast');
  if (!t) { t = document.createElement('div'); t.id = 'toast'; t.setAttribute('role', 'status'); document.body.append(t); }
  t.textContent = msg; t.className = 'on' + (bad ? ' bad' : '');
  clearTimeout(t._t); t._t = setTimeout(() => t.className = '', 3800);
}
export function ask(msg, { ok = '네', no = '아니요', danger = false, type = '' } = {}) {
  return new Promise(res => {
    const d = document.createElement('dialog');
    d.innerHTML = `<form method="dialog"><p>${esc(msg).replace(/\n/g, '<br>')}</p>${type ? `<input id="ask-type" autocomplete="off" placeholder="${esc(type)}" aria-label="확인 글자">` : ''}
      <div class="row end"><button value="no" class="btn">${esc(no)}</button><button value="ok" class="btn ${danger ? 'red' : 'pri'}">${esc(ok)}</button></div></form>`;
    document.body.append(d); d.showModal();
    d.addEventListener('close', () => {
      const typed = !type || $('input', d).value.trim() === type;
      const yes = d.returnValue === 'ok' && typed;
      if (d.returnValue === 'ok' && !typed) toast('글자가 달라서 멈췄어요', true);
      d.remove(); res(yes);
    });
  });
}
export function askText(msg, value) {
  return new Promise(res => {
    const d = document.createElement('dialog');
    d.innerHTML = `<form method="dialog"><label for="ask-t" style="margin-top:0">${esc(msg)}</label><input id="ask-t" maxlength="20" autocomplete="off" value="${esc(value)}"><div class="row end"><button value="no" class="btn" formnovalidate>취소</button><button value="ok" class="btn pri">저장</button></div></form>`;
    document.body.append(d); d.showModal(); const i = $('input', d); i.select();
    i.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); d.close('ok'); } };
    d.addEventListener('close', () => { const v = d.returnValue === 'ok' ? cleanName(i.value) : null; d.remove(); res(v); });
  });
}
export function errMsg(e) {
  return ({
    'auth/too-many-requests': '여러 번 틀려서 잠시 막혔어요. 조금 뒤에 다시 해 주세요.',
    'auth/network-request-failed': '인터넷 연결을 확인해 주세요.',
    'auth/operation-not-allowed': 'Firebase에서 로그인 방법을 아직 켜지 않았어요. 설치 안내 3단계를 확인해 주세요.',
    'auth/unauthorized-domain': 'Firebase 승인된 도메인에 이 주소가 없어요. 설치 안내 7단계를 확인해 주세요.',
    'auth/popup-closed-by-user': '로그인 창이 닫혔어요.',
    'auth/popup-blocked': '로그인 창이 막혔어요. 주소창 오른쪽에서 팝업을 허용해 주세요.',
    'permission-denied': '할 수 없는 일이에요. 선생님께 말씀해 주세요.',
    'unavailable': '인터넷 연결을 확인해 주세요.'
  })[e?.code] || `문제가 생겼어요 (${e?.code || e?.message || '알 수 없음'})`;
}

/* ---------- 새 버전 알림: 저절로 새로고침하지 않음 ---------- */
export async function checkVersion() {
  try {
    const r = await fetch(new URL('../version.json', import.meta.url), { cache: 'no-store' });
    if ((await r.json()).v > VERSION && !$('#newver')) {
      const b = document.createElement('div'); b.id = 'newver';
      b.innerHTML = '<span>새 버전이 있어요. 쓰던 글을 저장한 뒤 눌러 주세요.</span><button class="btn">새로 열기</button>';
      $('button', b).onclick = () => location.reload();
      document.body.prepend(b);
    }
  } catch { /* 인터넷이 없으면 다음에 확인 */ }
}
checkVersion(); setInterval(checkVersion, 15 * 60e3);

/* ---------- 학년도: 3월부터 다음 해 2월 ---------- */
export const schoolYear = (d = new Date()) => String(d.getMonth() >= 2 ? d.getFullYear() : d.getFullYear() - 1);

/* ---------- 처음 넣어 둘 질문과 안내문 (관리자 화면에서 고칠 수 있음) ---------- */
// f는 서식: {힌트}가 학생이 채우는 빈칸. 줄 끝에 있는 빈칸은 크게, 글 사이에 있는 빈칸은 작게 나옴
export const QUESTIONS = [
  { id: 'q1', q: '한마디로 어떤 선생님인가요?', t: '한마디로 이런 선생님', f: '우리 선생님은 {동물, 물건, 캐릭터} 같은 선생님이에요.\n왜냐하면 {왜 그렇게 생각했나요? 정말 있었던 일을 써 주세요}' },
  { id: 'q2', q: '선생님이 자주 하시는 말은?', t: '자주 하시는 말', f: '선생님은 “{자주 하시는 말}” 하고 자주 말씀하세요.\n이 말은 주로 {언제 하시나요? 들으면 어떤 기분인가요?}' },
  { id: 'q3', q: '선생님이 잘하시는 것은?', t: '잘하시는 것', f: '우리 선생님이 제일 잘하시는 건 바로 {잘하시는 것}!\n그걸 알게 된 건 {언제였나요? 어떤 모습을 봤나요?}' },
  { id: 'q4', q: '선생님은 언제 기뻐하시나요?', t: '이럴 때 기뻐하세요', f: '선생님은 우리가 {무엇을 할} 때 기뻐하세요.\n그때 선생님은 {표정은 어땠나요? 뭐라고 하셨나요?}' },
  { id: 'q5', q: '우리 반에서 꼭 지키는 약속은?', t: '우리 반 약속', f: '우리 반이 꼭 지키는 약속은 “{약속 한 가지}”\n이 약속을 지키면 {무엇이 좋은가요? 왜 생긴 약속일까요?}' },
  { id: 'q6', q: '가장 기억나는 수업이나 활동은?', t: '기억나는 하루', f: '가장 기억나는 날은 {무엇을 했던} 날이에요.\n그날 {어떤 장면이 떠오르나요? 기분은 어땠나요?}' },
  { id: 'q7', q: '후배에게 주는 꿀팁은?', t: '후배에게 주는 꿀팁', f: '후배야, 이 반에서는 “{한 줄 꿀팁}” 이것만 기억해!\n왜냐하면 {3월의 나에게 알려 주듯이 써 주세요}' },
  { id: 'q8', q: '선생님께 드리는 한마디', t: '선생님께 드리는 한마디', f: '선생님, {고마웠던 날이나 아직 못 한 말을 써 주세요}\n마지막으로 {선생님께 하고 싶은 인사}' }
];
// 예전에 만든 학년도에는 서식이 없어서 기본 서식을 붙여 줌
export const formOf = q => q.f || QUESTIONS.find(d => d.id === q.id && d.q === q.q)?.f || `${q.s || ''} {${q.h || '여기에 써 주세요'}}`;
// 서식을 글자와 빈칸으로 나눔. 짝수 자리는 글자, 홀수 자리는 빈칸의 힌트
export const partsOf = q => { const p = formOf(q).split(/\{([^{}]*)\}/); return p.length > 1 ? p : [p[0] + ' ', '여기에 써 주세요', '']; };
export const fillForm = (q, b) => partsOf(q).map((x, i) => i % 2 ? (b[(i - 1) / 2] || '').trim() : x).join('').trim();
// 쓰기는 처음부터 열려 있고, 선생님이 닫았을 때만 닫힘
export const isOpen = y => !!y && y.closed !== true;

export const NOTICE = `내년 3월, 이 교실 문 앞에 누군가 서 있을 거예요.

새 반, 새 친구, 처음 보는 선생님. 조금 떨리는 얼굴로요.
작년 3월의 여러분처럼요.

그 친구에게 우리 선생님이 어떤 사람인지 말해 줄 수 있는 사람은, 1년을 함께 보낸 여러분뿐이에요.

멋진 말을 찾지 않아도 돼요.
같이 웃었던 날, 혼나고 속상했던 날, 틀렸는데도 다시 해 봤던 날.
여러분이 정말로 겪은 하루면 충분해요.

천천히 떠올려 보세요. 그리고 내 이야기를 내 말로 써 주세요.

여러분이 쓴 두 줄이 누군가의 떨리는 첫날을 조금 덜 무섭게 해 줄 거예요.
그리고 선생님은 이 글을 오래오래 꺼내 볼 거예요.`;

/* ---------- 교실 문 그림 ---------- */
export const DOOR = `<svg viewBox="0 0 320 300" role="img" aria-label="교실 문 앞에 선 아이" class="door">
<rect width="320" height="300" fill="#ffd45e"/><rect y="244" width="320" height="56" fill="#e2a93a"/>
<rect x="96" y="34" width="150" height="212" rx="4" fill="#1d4fb8"/><rect x="104" y="42" width="134" height="204" fill="#2f69dc"/>
<rect x="120" y="60" width="102" height="72" rx="3" fill="#fff6d6"/><path d="M120 132V96l102-30v66z" fill="#ffe9a3"/>
<rect x="120" y="152" width="102" height="76" rx="3" fill="#2459c6"/><circle cx="225" cy="150" r="6" fill="#ffd45e"/>
<rect x="136" y="8" width="70" height="24" rx="3" fill="#fff"/><path d="M146 20h50" stroke="#1f2a44" stroke-width="4" stroke-linecap="round"/>
<ellipse cx="74" cy="270" rx="38" ry="7" fill="#c28e28"/>
<path d="M60 230h10v38H58zM78 230h10l3 38H79z" fill="#1f2a44"/><path d="M50 178q24-14 48 0l4 58H46z" fill="#fff"/>
<rect x="38" y="182" width="24" height="44" rx="9" fill="#e8483c"/><path d="M96 186l14 34" stroke="#f3c09a" stroke-width="9" stroke-linecap="round"/>
<circle cx="74" cy="150" r="26" fill="#f3c09a"/><path d="M47 150q-2-32 28-31 29 1 26 28-12-3-20-12-8 14-34 15z" fill="#33231c"/>
<circle cx="84" cy="153" r="2.6" fill="#1f2a44"/><circle cx="95" cy="152" r="2.6" fill="#1f2a44"/><path d="M85 163q5 4 9 0" stroke="#1f2a44" stroke-width="2.4" fill="none" stroke-linecap="round"/>
</svg>`;

/* ---------- 소개장 한 장 ---------- */
export function introHTML(d) {
  const block = q => (d.blocks?.[q.id] || []).length
    ? `<section class="i-${q.id}"><h3>${esc(q.t || q.q)}</h3>${d.blocks[q.id].map(t => `<p>${esc(t)}</p>`).join('')}</section>` : '';
  return `<article class="intro"><header><h1>우리 선생님을 소개합니다</h1><p>${esc(d.teacher ? d.teacher + ' 선생님' : '')}</p></header>
    <div class="igrid"><div class="ipic">${DOOR}<span>여기에 우리가 그린 선생님을 붙여요</span></div>${(d.questions || []).map(block).join('')}</div>
    <footer>${esc(d.year)}학년도 ${esc(d.className || '')} 드림</footer></article>`;
}
