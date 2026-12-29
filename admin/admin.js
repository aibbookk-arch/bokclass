import { $, esc, A, F, auth, db, at, ready, firebaseConfig, initializeApp, whenAuth, keyOf, mailOf, passOf, toast, ask, askText, errMsg, classView, clsName, onClass, schoolYear, QUESTIONS, NOTICE, isOpen, formOf, questionsOf } from '../shared/app.js?v=15';
import { teacherForm, whoAmI, accountCard, bindAccount, ownerId, hasRoom } from '../shared/tlogin.js?v=15';
import { introHTML, studentPoster, lookOf, powerOf } from '../shared/poster.js?v=15';
const m = $('#m');
const S = { tab: 'list', mode: 'q', who: 0, q: 'q1', all: [], roster: [], slots: {}, view: { cur: '', html: '' }, ans: {}, picks: {}, offs: [] };
const run = fn => async (...a) => { try { await fn(...a); } catch (x) { console.error(x); toast(errMsg(x), true); } };
const qs = () => questionsOf(S.year);
const of = (k, q) => S.ans[`${k}_${q}`];
const count = k => qs().filter(q => of(k, q.id)).length;
// 볼 반만 남김. 비번을 만들었는지는 slots에서 봄
const mine = () => S.year?.g ? `${S.year.g}-${S.year.c}` : '';
const pick = () => { S.view = classView(S.all, mine()); S.roster = S.view.roster; S.who = Math.min(S.who, Math.max(0, S.roster.length - 1)); };
const nameOf = k => S.all.find(p => p.key === k)?.name || '(명단에 없음)';

/* ---------- 시작 ---------- */
(async () => {
  if (!ready) { m.innerHTML = '<h1>설치 중이에요</h1><p>config.js에 Firebase 연결 정보를 먼저 넣어 주세요.</p>'; return; }
  await whenAuth(); start();
})();
const start = run(async () => {
  $('#out').hidden = !auth.currentUser;
  if (!auth.currentUser) {
    teacherForm(m, start); return;
  }
  const who = await whoAmI();
  if (who === 'new') {
    m.innerHTML = `<h1>관리자를 정해요</h1><p style="margin:14px 0 20px"><b>${esc(auth.currentUser.email)}</b> 계정이 관리자가 돼요. 이 계정만 학생 글을 볼 수 있고, 나중에 이 화면에서 바꿀 수 없어요.</p><button class="btn pri" id="ok">이 계정을 관리자로 정하기</button>`;
    $('#ok').onclick = run(async () => {
      const ok = $('#ok'); ok.disabled = true; ok.textContent = '등록하고 있어요…';
      // 이미 등록됐으면(두 번 누름) 거절되므로, 거절돼도 start가 다시 확인함
      try { await F.setDoc(at.admin(), { uid: auth.currentUser.uid, at: F.serverTimestamp() }); }
      catch (x) { if (!(await F.getDoc(at.admin())).exists()) { ok.disabled = false; ok.textContent = '이 계정을 관리자로 정하기'; throw x; } }
      start();
    }); return;
  }
  if (who === 'no') { await A.signOut(auth); $('#out').hidden = true; teacherForm(m, start); return toast('선생님 계정이 아니거나 암호가 바뀌었어요. 다시 들어와 주세요.', true); }
  let now = (await F.getDoc(at.now())).data();
  if (!now) {
    m.innerHTML = '<h1>처음 준비를 하고 있어요</h1><p>잠깐만 기다려 주세요.</p>';
    // 관리자로 막 등록한 직후에는 서버가 몇 초 늦게 알아볼 수 있음
    for (let i = 0; ; i++) {
      try { await makeYear(schoolYear(), null); break; }
      catch (x) {
        if (x?.code !== 'permission-denied' || i >= 7) { m.innerHTML = '<h1>준비가 끝나지 않았어요</h1><p>잠시 뒤에 이 화면을 새로고침해 주세요.</p>'; throw x; }
        await new Promise(r => setTimeout(r, 2000));
      }
    }
    now = (await F.getDoc(at.now())).data();
  }
  S.now = now.year; S.owner = await ownerId().catch(() => ''); await openYear(now.year);
});
$('#out').onclick = async () => { S.offs.forEach(f => f()); await A.signOut(auth); location.reload(); };

async function makeYear(y, from, g, c) {
  const b = F.writeBatch(db), cls = g ? { g, c, className: clsName(`${g}-${c}`) } : { className: '' };
  b.set(at.year(y), { year: y, ...cls, qv: 2, questions: from ? questionsOf(from) : QUESTIONS, notice: from?.notice || NOTICE, min: from?.min || 40, closed: false, showAnswers: false, showNames: false, teacher: from?.teacher || '', schema: 1 });
  if (from) b.update(at.year(from.year), { closed: true });
  b.set(at.now(), { year: y, schema: 1, ...(g ? { g, c } : {}) }); await b.commit();
}
// 우리 반 정하기. 학생 화면에는 이 반 번호만 나옴
async function setClass(g, c) {
  const d = { g, c, className: clsName(`${g}-${c}`) }, b = F.writeBatch(db);
  b.update(at.year(S.y), d); if (S.y === S.now) b.set(at.now(), { year: S.y, schema: 1, g, c }); await b.commit();
  Object.assign(S.year, d); pick(); if (S.y !== S.now || S.intro?.public || Object.keys(S.picks).length) await saveIntro();
}
async function openYear(y) {
  S.offs.forEach(f => f()); S.offs = []; S.y = y; S.all = []; S.slots = {}; pick(); S.ans = {}; S.picks = {}; S.year = null; S.intro = null; S.who = 0;
  S.years = (await F.getDocs(F.collection(db, 'years'))).docs.map(d => d.id).filter(i => i !== '1000').sort().reverse();
  S.picks = (await F.getDoc(at.picks(y))).data()?.p || {};
  S.intro = (await F.getDoc(at.intro(y))).data() || { public: false, teacher: '' };
  const bad = x => toast(errMsg(x), true);
  S.offs.push(
    F.onSnapshot(at.year(y), d => { S.year = d.data(); pick(); live(); }, bad),
    F.onSnapshot(at.roster(y), r => { S.all = r.docs.map(d => ({ key: d.id, ...d.data() })); pick(); live(); }, bad),
    F.onSnapshot(at.slots(y), r => { S.slots = Object.fromEntries(r.docs.map(d => [d.id, d.data()])); live(); }, bad),
    F.onSnapshot(at.answers(y), r => { S.ans = Object.fromEntries(r.docs.map(d => [d.id, d.data()])); live(); }, bad));
}
// 글을 고치는 화면에서는 새 글이 들어와도 다시 그리지 않음
function live() { if (S.year && !($('#mk') && !S.year.g) && !(['set', 'intro'].includes(S.tab) && $('#tabs')) && !m.contains(document.activeElement?.closest('textarea,input'))) draw(); }

/* ---------- 틀 ---------- */
function draw() {
  $('#yr').textContent = `${S.y}학년도 ${S.year.className || ''}`;
  if (!S.year.g && S.y === S.now) return setup();
  const T = [['list', '명단과 진행'], ['ans', '답 보기'], ['intro', '우리 반 한 장'], ['set', '설정']];
  m.innerHTML = `<div class="card pickcls"><h2>${S.y}학년도 ${esc(S.year.className || '')} 선생님 소개서</h2><div class="row">${pickers()}</div></div>
    <div class="tabs" id="tabs">${T.map(([k, n]) => `<button class="btn ${S.tab === k ? 'on' : ''}" data-t="${k}">${n}</button>`).join('')}<span class="grow"></span>${S.view.html}</div>
    ${S.y !== S.now ? '<p class="warn">지난 학년도예요. 보기와 소개장 관리만 할 수 있어요.</p>' : ''}<div id="b"></div>`;
  bindPickers();
  $('#tabs').querySelectorAll('[data-t]').forEach(b => b.onclick = () => { S.tab = b.dataset.t; draw(); });
  onClass($('#tabs'), () => { pick(); S.who = 0; draw(); });
  ({ list: tabList, ans: tabAns, intro: tabIntro, set: tabSet })[S.tab]($('#b'));
}
/* ---------- 학년도, 학년, 반 고르기 ---------- */
const opt = (max, unit, v) => `${v ? '' : '<option value="">고르기</option>'}${Array.from({ length: max }, (_, i) => `<option value="${i + 1}" ${i + 1 === v ? 'selected' : ''}>${i + 1}${unit}</option>`).join('')}`;
const nextY = () => String(+S.now + 1);
const pickers = () => `<select id="ysel" aria-label="학년도">${[nextY(), ...S.years].map(y => `<option ${y === S.y ? 'selected' : ''} value="${y}">${y}학년도${y === nextY() ? ' 새로 만들기' : ''}</option>`).join('')}</select><select id="gsel" aria-label="학년">${opt(6, '학년', S.year.g)}</select><select id="csel" aria-label="반">${opt(10, '반', S.year.c)}</select>`;
function bindPickers() {
  $('#ysel').onchange = run(async e => { const y = e.target.value; if (S.years.includes(y)) return openYear(y); e.target.value = S.y; await newYear(); });
  for (const id of ['#gsel', '#csel']) $(id).onchange = run(async () => { const g = +$('#gsel').value, c = +$('#csel').value; if (!g || !c) return; await setClass(g, c); draw(); toast(`${g}학년 ${c}반으로 바꿨어요`); });
}
function setup() {                                            // 처음 한 번: 몇 학년도 몇 학년 몇 반인지 정함
  m.innerHTML = `<form class="card" id="mk" style="max-width:640px"><h1 style="font-size:38px">선생님 소개서 만들기</h1><p style="margin:10px 0 18px">몇 학년도 몇 학년 몇 반인지 골라 주세요. 나중에 바꿀 수 있어요.</p><div class="row"><select id="ysel" aria-label="학년도"><option value="${S.now}">${S.now}학년도</option><option value="${nextY()}">${nextY()}학년도</option></select><select id="gsel" aria-label="학년" required>${opt(6, '학년')}</select><select id="csel" aria-label="반" required>${opt(10, '반')}</select></div><div class="row" style="margin-top:20px"><button class="btn pri grow" id="mkgo">소개서 만들기</button></div></form>`;
  $('#mk').onsubmit = run(async e => {
    e.preventDefault(); const y = $('#ysel').value, g = +$('#gsel').value, c = +$('#csel').value; $('#mkgo').disabled = true;
    try { if (y === S.now) { await setClass(g, c); draw(); } else { await makeYear(y, S.year, g, c); S.now = y; await openYear(y); } toast(`${y}학년도 ${g}학년 ${c}반 소개서를 만들었어요`); }
    finally { if ($('#mkgo')) $('#mkgo').disabled = false; }
  });
}
async function newYear() {
  const n = nextY(), d = document.createElement('dialog');
  d.innerHTML = `<form method="dialog"><p><b>${n}학년도 소개서를 새로 만들어요.</b><br>${S.now}학년도는 닫히고, 질문은 복사되고, 학생은 새로 등록해요. 지난 글은 그대로 볼 수 있어요.</p><div class="row"><select id="ng" aria-label="새 학년" required>${opt(6, '학년')}</select><select id="nc" aria-label="새 반" required>${opt(10, '반')}</select></div><div class="row end" style="margin-top:18px"><button value="no" class="btn" formnovalidate>아니요</button><button value="ok" class="btn pri">만들기</button></div></form>`;
  document.body.append(d); d.showModal(); await new Promise(res => d.addEventListener('close', res, { once: true }));
  const g = +$('#ng', d).value, c = +$('#nc', d).value, yes = d.returnValue === 'ok' && g && c; d.remove(); if (!yes) return;
  const from = S.y === S.now ? S.year : (await F.getDoc(at.year(S.now))).data();
  await makeYear(n, from, g, c); S.now = n; S.tab = 'list'; await openYear(n); toast(`${n}학년도 ${g}학년 ${c}반 소개서를 만들었어요`);
}
const on = (sel, ev, fn) => $('#b').querySelectorAll(sel).forEach(e => e[ev] = run(() => fn(e)));

/* ---------- 명단과 진행 ---------- */
const seat = p => `${S.view.cur ? '' : `${p.g}-${p.c} `}${p.n}번`;
function tabList(b) {
  const full = S.roster.filter(p => count(p.key) === qs().length).length, cur = S.y === S.now, others = cur && mine() ? S.all.filter(p => !S.roster.includes(p)) : [];
  b.innerHTML = `${cur && !hasRoom(S.owner) ? '<p class="warn row"><span class="grow">구글 대신 쓸 <b>선생님 방 암호</b>를 아직 안 정했어요.</span><button class="btn sm" id="mkid">정하러 가기</button></p>' : ''}${cur ? `<div class="card row"><div class="grow"><h2>${isOpen(S.year) ? '지금 쓸 수 있어요' : '쓰기를 닫았어요'}</h2><p class="mut" style="margin:4px 0 0">${isOpen(S.year) ? '학생이 들어오면 바로 쓰고 고칠 수 있어요.' : '학생은 쓴 글을 보기만 해요.'}</p></div><button class="btn ${isOpen(S.year) ? '' : 'pri'}" id="open">${isOpen(S.year) ? '쓰기 닫기' : '다시 열기'}</button></div>` : ''}
    <h2 style="margin:26px 0 10px">${S.roster.length}명 중 ${full}명 완성</h2>
    <p>학생이 첫 화면에서 번호와 이름을 넣고 들어오면 여기에 저절로 나타나요.</p>
    ${S.roster.map(p => `<div class="ros"><b>${seat(p)} ${esc(p.name)}</b><div class="meter"><i style="width:${count(p.key) / qs().length * 100}%"></i></div><span>${count(p.key)}/${qs().length}</span><div class="row"><button class="btn sm" data-see="${p.key}">글 보기</button>${cur ? `<button class="btn sm" data-name="${p.key}">이름 고치기</button><button class="btn sm" data-reset="${p.key}" ${S.slots[p.key]?.joined ? '' : 'disabled'}>${S.slots[p.key]?.joined ? '비번 초기화' : '새 비번 기다리는 중'}</button><button class="btn sm" data-del="${p.key}">빼기</button>` : ''}</div></div>`).join('') || '<p class="warn">아직 들어온 학생이 없어요. 첫 화면 주소를 학생에게 알려 주세요.</p>'}
    ${others.length ? `<h2 style="margin:30px 0 10px">다른 반으로 등록된 학생 ${others.length}명</h2><p>지금 고른 반이 아니에요. 잘못 등록된 학생이면 빼 주세요.</p>${others.map(p => `<div class="row" style="margin:0 0 8px"><b class="grow">${p.g}-${p.c} ${p.n}번 ${esc(p.name)}</b><button class="btn sm" data-del="${p.key}">빼기</button></div>`).join('')}` : ''}`;
  on('#open', 'onclick', async () => {
    const o = !isOpen(S.year); await F.updateDoc(at.year(S.y), { closed: !o }); toast(o ? '열었어요' : '닫았어요');
  });
  on('#mkid', 'onclick', () => { S.tab = 'set'; draw(); $('#ac').scrollIntoView(); $('#npw').focus({ preventScroll: true }); });
  on('[data-see]', 'onclick', e => { S.tab = 'ans'; S.mode = 'p'; S.who = S.roster.findIndex(p => p.key === e.dataset.see); draw(); });
  on('[data-reset]', 'onclick', async e => {
    const p = S.roster.find(x => x.key === e.dataset.reset);
    if (!await ask(`${p.name} 학생의 비번을 초기화할까요?\n쓴 글은 그대로 남고, 다음에 들어올 때 새 비번을 정해요.`, { ok: '초기화' })) return;
    await F.updateDoc(at.slot(S.y, p.key), { gen: F.increment(1), joined: false }); toast('초기화했어요');
  });
  on('[data-name]', 'onclick', async e => {
    const p = S.all.find(x => x.key === e.dataset.name), v = await askText(`${p.g}학년 ${p.c}반 ${p.n}번 학생의 이름`, p.name);
    if (v === null || v === p.name) return; if (!/^[가-힣a-zA-Z]{2,20}$/.test(v)) return toast('이름을 바르게 적어 주세요', true);
    await F.updateDoc(at.person(S.y, p.key), { name: v }); toast('고쳤어요. 학생도 이 이름으로 들어와야 해요.');
  });
  on('[data-del]', 'onclick', async e => {
    const p = S.all.find(x => x.key === e.dataset.del), n = count(p.key);
    if (!await ask(`${p.name} 학생을 명단에서 뺄까요?\n${n ? `쓴 글 ${n}개와 ` : ''}맞춤법 앱의 기록도 함께 지워지고 되돌릴 수 없어요.`, { ok: '빼기', danger: true })) return;
    const bt = F.writeBatch(db); qs().forEach(q => of(p.key, q.id) && bt.delete(at.answer(S.y, p.key, q.id))); bt.delete(at.spell(S.y, p.key)); bt.delete(at.person(S.y, p.key)); bt.update(at.slot(S.y, p.key), { gen: F.increment(1), joined: false }); await bt.commit(); toast('뺐어요. 이 번호로 다시 등록할 수 있어요.');
  });
}

/* ---------- 답 보기 ---------- */
const picked = (id, q) => (S.picks[q] || []).some(p => p.id === id);
function card(k, q, title) {
  const a = of(k, q.id), id = `${k}_${q.id}`;
  if (!a) return `<div class="card hid"><b>${esc(title)}</b><p class="mut" style="margin:6px 0 0">아직 안 썼어요.</p></div>`;
  return `<div class="card ${a.hidden ? 'hid' : ''} ${picked(id, q.id) ? 'pick' : ''}"><b>${esc(title)}</b><p class="hand" style="margin:8px 0">${esc(a.text)}</p><div class="row"><button class="btn sm ${picked(id, q.id) ? 'on' : ''}" data-pick="${id}">${picked(id, q.id) ? '소개장에서 빼기' : '소개장에 넣기'}</button><button class="btn sm" data-hide="${id}">${a.hidden ? '숨김 풀기' : '숨기기'}</button></div></div>`;
}
function tabAns(b) {
  const M = [['q', '질문별'], ['p', '학생별'], ['all', '전체']], p = S.roster[S.who];
  let body = '';
  if (!S.roster.length) body = '<p class="mut">아직 들어온 학생이 없어요.</p>';
  else if (S.mode === 'q') { const q = qs().find(x => x.id === S.q); body = `<div class="row" style="margin-bottom:18px">${qs().map((x, i) => `<button class="btn sm ${x.id === S.q ? 'on' : ''}" data-q="${x.id}">${i + 1}</button>`).join('')}</div><h2 style="margin-bottom:14px">${esc(q.q)}</h2><div class="ans">${S.roster.filter(r => of(r.key, q.id)).map(r => card(r.key, q, r.name)).join('') || '<p class="mut">아직 쓴 글이 없어요.</p>'}</div>`; }
  else if (S.mode === 'p') body = `<div class="row" style="margin-bottom:18px"><button class="btn sm" data-mv="-1">이전</button><select id="who" aria-label="학생">${S.roster.map((r, i) => `<option value="${i}" ${i === S.who ? 'selected' : ''}>${esc(r.name)} (${count(r.key)}/${qs().length})</option>`).join('')}</select><button class="btn sm" data-mv="1">다음</button><button class="btn sm" id="pr1">이 학생 인쇄</button></div>${sheet(p)}<h2 style="margin:28px 0 14px">글 숨기기와 고르기</h2><div class="ans">${qs().map((q, i) => card(p.key, q, `${i + 1}. ${q.q}`)).join('')}</div>`;
  else body = S.roster.map(r => `<h2 style="margin:26px 0 12px">${esc(r.name)} <span class="mut">${count(r.key)}/${qs().length}</span></h2><div class="ans">${qs().map((q, i) => card(r.key, q, `${i + 1}. ${q.q}`)).join('')}</div>`).join('');
  b.innerHTML = `<div class="row" style="margin-bottom:18px">${M.map(([k, n]) => `<button class="btn sm ${S.mode === k ? 'on' : ''}" data-m="${k}">${n}</button>`).join('')}<span class="grow"></span><button class="btn sm" id="prall">학생별로 전체 인쇄</button></div>${body}`;
  on('[data-m]', 'onclick', e => { S.mode = e.dataset.m; draw(); });
  on('[data-q]', 'onclick', e => { S.q = e.dataset.q; draw(); });
  on('[data-mv]', 'onclick', e => { S.who = (S.who + +e.dataset.mv + S.roster.length) % S.roster.length; draw(); });
  on('#who', 'onchange', e => { S.who = +e.value; draw(); });
  on('#pr1', 'onclick', () => print(sheet(p))); on('#prall', 'onclick', () => { const L = S.roster.filter(p => count(p.key)); if (!L.length) return toast('아직 쓴 글이 없어요', true); print(L.map(sheet).join('')); });
  on('[data-hide]', 'onclick', async e => {
    const id = e.dataset.hide, a = S.ans[id], h = !a.hidden;
    await F.updateDoc(F.doc(at.answers(S.y), id), { hidden: h }); S.ans[id].hidden = h;
    if (h && picked(id, a.q)) await setPicks(a.q, S.picks[a.q].filter(p => p.id !== id));
    if (S.year.showAnswers) await publish(S.year.showNames);
    draw(); toast(h ? '숨겼어요. 공개해도 보이지 않아요.' : '숨김을 풀었어요');
  });
  on('[data-pick]', 'onclick', async e => {
    const id = e.dataset.pick, a = S.ans[id], L = S.picks[a.q] || [];
    if (picked(id, a.q)) await setPicks(a.q, L.filter(p => p.id !== id));
    else { if (a.hidden) return toast('숨긴 글은 넣을 수 없어요', true); if (L.length >= 6) return toast('칸마다 6개까지 넣을 수 있어요', true); await setPicks(a.q, [...L, { id, t: a.text }]); }
    draw(); toast('소개장에 반영했어요');
  });
}
// 학생 한 명이 쓴 것을 소개장 한 장으로
const sheet = p => studentPoster({ year: S.y, className: clsName(`${p.g}-${p.c}`), teacher: S.intro.teacher, name: p.name, questions: qs(), get: q => of(p.key, q.id) });
function print(html) {                          // 한 장이 A4를 넘으면 읽을 수 있는 크기까지만 줄임
  const box = $('#print'); box.innerHTML = html; box.className = 'paper measure'; let over = 0;
  for (const el of box.children) {
    let z = 1; while (z > .6 && el.getBoundingClientRect().height > 1030) { z -= .02; el.style.zoom = z; el.style.width = `${190 / z}mm`; }
    if (el.getBoundingClientRect().height > 1030) over++;
  }
  if (over) toast('글이 많아서 한 장을 넘는 것이 있어요.', true);
  box.className = 'paper'; document.body.classList.add('printing');
  addEventListener('afterprint', () => document.body.classList.remove('printing'), { once: true });
  Promise.all([...box.querySelectorAll('img')].map(i => i.decode().catch(() => {}))).then(() => setTimeout(() => window.print(), 60));      // 그림이 다 뜬 뒤에 인쇄
}

/* ---------- 소개장 ---------- */
// 능력마다 5점을 준 사람 수. 숨긴 글은 빼고 셈
function classHero() {
  const B = S.roster.map(p => of(p.key, 'q1')).filter(a => a && !a.hidden && a.b?.length === 4).map(a => powerOf(a.b)); if (!B.length) return {};
  return { n: B.length, top: B[0].map((_, i) => B.filter(b => b[i] === 5).length) };
}
/* 한 번에 모으기: 칸마다 짧은 문장을 서로 다른 학생에게서 골라 담음. 반 친구 이름이 든 문장과 숨긴 글은 넣지 않음 */
const MANY = { q1: 1, q2: 5, q3: 4, q4: 4, q5: 4, q6: 5, q7: 4, q8: 3 };
function gather() {
  const names = S.all.flatMap(p => [p.name, ...(p.name.length > 2 ? [p.name.slice(1)] : [])]), out = {}, used = {};
  const okay = t => [...t].length >= 3 && !names.some(n => t.includes(n)), mix = L => L.map(v => [Math.random(), v]).sort((a, b) => a[0] - b[0]).map(v => v[1]);
  const bits = t => (t.match(/[^.!?\n]+[.!?~]*/g) || [t]).map(x => x.trim()).filter(okay);
  const best = t => { const b = bits(t), first = (t.match(/[^.!?\n]+[.!?~]*/) || [''])[0].trim(), fit = x => [...x].length >= 8 && [...x].length <= 48; return b[0] === first && fit(first) ? first : b[0] === first && !fit(first) && b[1] && fit(b[1]) ? ([...first].length < 8 ? `${first} ${b[1]}` : first) : b[0]; };      // 뜻이 통하게 첫 문장을 씀. 너무 짧으면 다음 문장까지
  for (const q of qs()) {
    const A0 = mix(S.roster.map(p => ({ id: `${p.key}_${q.id}`, k: p.key, a: of(p.key, q.id) })).filter(x => x.a?.b && !x.a.hidden)), L = [];
    if (q.id === 'q1') {                                        // 가장 많이 나온 별명
      const c = {}; A0.forEach(x => { const n = x.a.b[0]; if (okay(n)) c[n] = (c[n] || 0) + 1; });
      const n = Object.entries(c).sort((a, b) => b[1] - a[1])[0]?.[0], x = A0.find(v => v.a.b[0] === n && best(v.a.b[1])); if (x) L.push({ id: x.id, t: `${n}\n${best(x.a.b[1])}` });
    } else {
      const seen = new Set();
      for (const x of A0.sort((a, b) => (used[a.k] || 0) - (used[b.k] || 0))) {          // 아직 안 뽑힌 학생부터
        if (L.length >= (MANY[q.id] || 4)) break;
        const t = q.id === 'q5' ? (okay(x.a.b[0]) ? `“${x.a.b[0]}”` : '') : /^1\. /.test(x.a.text) ? mix(x.a.b.filter(okay))[0] : best(x.a.text), key = (t || '').replace(/[^가-힣a-zA-Z0-9]/g, '');
        if (!t || seen.has(key)) continue; seen.add(key); used[x.k] = (used[x.k] || 0) + 1; L.push({ id: x.id, t });
      }
    }
    if (L.length) out[q.id] = L;
  }
  return out;
}
const introDoc = () => ({ ...classHero(), year: S.y, className: S.year.className, teacher: S.intro.teacher || '', public: !!S.intro.public, questions: qs().map(({ id, q, t }) => ({ id, q, t: t || q })), blocks: Object.fromEntries(Object.entries(S.picks).map(([k, L]) => [k, L.map(p => p.t)])) });
// 소개장에는 고른 문장만 넣고, 누가 썼는지는 private 에만 둠
async function saveIntro() { const bt = F.writeBatch(db); bt.set(at.picks(S.y), { p: S.picks }); bt.set(at.intro(S.y), introDoc()); if (S.year.teacher !== (S.intro.teacher || '')) bt.update(at.year(S.y), { teacher: S.intro.teacher || '' }); await bt.commit(); }
async function setPicks(q, L) { S.picks = { ...S.picks, [q]: L }; await saveIntro(); }
function tabIntro(b) {
  const n = Object.values(S.picks).flat().length, w = S.roster.filter(p => count(p.key)).length;
  b.innerHTML = `<div class="card row"><div class="grow"><h2>우리 반 글을 한 장으로 모아요</h2><p class="mut" style="margin:4px 0 0">${w}명이 쓴 글에서 칸마다 짧은 문장을 골라 담아요. 이름은 나오지 않아요.</p></div><button class="btn ${n ? '' : 'pri'}" id="ga" ${w ? '' : 'disabled'}>${n ? '다시 모으기' : '한 번에 모으기'}</button></div>
    ${n ? `<div class="card row"><div class="grow"><h2>${S.intro.public ? '누구나 볼 수 있어요' : '아직 나만 보여요'}</h2><p class="mut" style="margin:4px 0 0">${S.intro.public ? '첫 화면의 소개장 보기에서 열려요.' : '공개하면 새 학생들이 로그인 없이 볼 수 있어요. 끝까지 읽어 보고 공개해 주세요.'}</p></div><button class="btn" id="pi">인쇄</button><button class="btn ${S.intro.public ? '' : 'pri'}" id="pub">${S.intro.public ? '공개 끄기' : '공개하기'}</button></div>` : ''}
    <div class="card"><label for="tn" style="margin-top:0">선생님 성함</label><input id="tn" maxlength="20" value="${esc(S.intro.teacher || '')}"><details ${n ? '' : 'hidden'} style="margin-top:14px"><summary style="cursor:pointer;font-weight:700;min-height:44px">문장 고치기</summary><p class="mut">빼고 싶은 문장은 칸을 비우고 저장해 주세요.</p>${qs().map(q => (S.picks[q.id] || []).map((p, i) => `<label for="x-${q.id}-${i}">${esc(q.t || q.q)}</label><textarea rows="2" id="x-${q.id}-${i}" data-x="${q.id}" data-j="${i}">${esc(p.t)}</textarea>`).join('')).join('')}</details><div class="row" style="margin-top:14px"><button class="btn pri" id="si">저장</button></div></div>${n ? introHTML(introDoc()) : ''}`;
  on('#ga', 'onclick', async () => {
    if (n && !await ask('문장을 새로 골라 담을까요?\n지금 담긴 문장과 고친 내용은 바뀌어요.', { ok: '다시 모으기' })) return;
    const P = gather(); if (!Object.keys(P).length) return toast('모을 글이 아직 없어요', true);
    S.picks = P; if (S.intro.public) S.intro.public = false; await saveIntro(); draw(); toast('한 장으로 모았어요. 읽어 보고 공개해 주세요.');
  });
  on('#si', 'onclick', async () => {
    S.intro.teacher = $('#tn').value.trim().replace(/\s*선생님$/, ''); $('#b').querySelectorAll('[data-x]').forEach(t => { S.picks[t.dataset.x][+t.dataset.j].t = t.value.trim(); });
    S.picks = Object.fromEntries(Object.entries(S.picks).map(([k, L]) => [k, L.filter(p => p.t)]).filter(([, L]) => L.length)); await saveIntro(); draw(); toast('저장했어요');
  });
  on('#pi', 'onclick', () => print(introHTML(introDoc())));
  on('#pub', 'onclick', async () => {
    if (!S.intro.public && !n) return toast('소개장에 넣을 글을 먼저 골라 주세요', true);
    if (!S.intro.public && !await ask('우리 반 사용 설명서를 누구나 볼 수 있게 공개할까요?\n친구 이름이나 다칠 만한 말이 없는지 확인했나요?', { ok: '공개하기' })) return;
    S.intro.public = !S.intro.public; await saveIntro(); draw(); toast(S.intro.public ? '공개했어요' : '공개를 껐어요');
  });
}

/* ---------- 학생에게 전체 공개 ---------- */
// 공개본에는 글만 섞어서 담고, 이름은 선생님이 허락할 때만 넣음
async function publish(names) {
  const items = {};
  for (const q of qs()) {
    const L = S.roster.filter(p => of(p.key, q.id) && !of(p.key, q.id).hidden).map(p => ({ t: of(p.key, q.id).text, ...(names ? { n: p.name } : {}) }));
    for (let i = L.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [L[i], L[j]] = [L[j], L[i]]; }
    items[q.id] = L;
  }
  const bt = F.writeBatch(db); bt.set(at.shared(S.y), { items, at: F.serverTimestamp() }); bt.update(at.year(S.y), { showAnswers: true, showNames: names }); await bt.commit();
}

/* ---------- 설정 ---------- */
function tabSet(b) {
  const y = S.year, cur = S.y === S.now;
  b.innerHTML = `${cur ? accountCard(S.owner) : ''}<div class="card"><h2>학생에게 전체 글 공개</h2><p style="margin:8px 0">${y.showAnswers ? `지금 공개 중이에요. 이름은 ${y.showNames ? '보여요' : '가려져 있어요'}. 공개한 뒤에 쓰거나 고친 글은 다시 공개해야 보여요.` : '지금은 선생님만 볼 수 있어요. 숨긴 글은 공개해도 보이지 않아요.'}</p><label class="check"><input type="checkbox" id="nm" ${y.showNames ? 'checked' : ''}>이름도 함께 보여 주기</label><div class="row"><button class="btn pri" id="pa">${y.showAnswers ? '최신 글로 다시 공개' : '전체 글 공개하기'}</button>${y.showAnswers ? '<button class="btn" id="ph">공개 끄기</button>' : ''}</div></div>
    <div class="card"><h2>글자 수와 안내문</h2><label for="mn">2줄로 볼 글자 수</label><input id="mn" type="number" min="10" max="150" value="${y.min}"><label for="nt">쓰기 전 안내문</label><textarea id="nt" rows="12">${esc(y.notice)}</textarea><div class="row" style="margin-top:14px"><button class="btn pri" id="sv">저장</button></div></div>
    <details class="card"><summary style="font:24px 'Do Hyeon',sans-serif;cursor:pointer">질문 바꾸기</summary><p class="mut" style="margin-top:10px">학생이 쓰기 시작한 뒤에는 뜻이 달라지게 바꾸지 말아 주세요. 서식에서 {중괄호} 자리가 학생이 채우는 빈칸이고, 안에 적은 말은 흐린 안내로 보여요.</p>${qs().map((q, i) => `<div class="qed"><label for="q-${i}">${i + 1}번 질문</label><input id="q-${i}" maxlength="60" value="${esc(q.q)}"><label for="f-${i}">서식</label><textarea id="f-${i}" maxlength="200" rows="3">${esc(formOf(q))}</textarea><label for="t-${i}">소개장 제목</label><input id="t-${i}" maxlength="30" value="${esc(q.t)}"></div>`).join('')}<div class="row" style="margin-top:14px"><button class="btn pri" id="sq">질문 저장</button></div></details>
    <div class="card"><h2>백업과 새 학년도</h2><p style="margin:8px 0 14px">백업 파일에는 학생 이름과 글이 들어 있어요. 안전한 곳에 보관해 주세요.</p><div class="row"><button class="btn" id="bk">백업 파일 받기</button>${cur ? `<button class="btn" id="ny">${+S.y + 1}학년도 만들기</button>` : ''}<button class="btn" id="rm">학생 글 지우기</button></div></div>
    <div class="card"><h2>설치 점검</h2><p style="margin:8px 0 14px">시험용 학생 두 명으로 저장과 잠금이 제대로 되는지 확인하고, 끝나면 지워요. 설치한 날 한 번 눌러 주세요.</p><button class="btn" id="ck">점검하기</button><div id="ckr" role="status"></div></div>`;
  const upd = (d, msg) => F.updateDoc(at.year(S.y), d).then(() => { Object.assign(S.year, d); draw(); toast(msg); });
  if (cur) bindAccount(S.owner, id => { S.owner = id; draw(); });
  on('#pa', 'onclick', async () => {
    const n = $('#nm').checked;
    if (!await ask(`${S.view.cur ? clsName(S.view.cur) + ' ' : ''}학생들의 글을 모두가 볼 수 있게 할까요?\n이름은 ${n ? '함께 보여요' : '보이지 않아요'}.`, { ok: '공개하기' })) return;
    await publish(n); Object.assign(S.year, { showAnswers: true, showNames: n }); draw(); toast('공개했어요');
  });
  on('#ph', 'onclick', () => upd({ showAnswers: false }, '공개를 껐어요'));
  on('#sv', 'onclick', async () => {
    const min = Math.min(150, Math.max(10, +$('#mn').value || 40));
    await upd({ min, notice: $('#nt').value.trim() || NOTICE }, '저장했어요'); await saveIntro();
  });
  on('#sq', 'onclick', async () => {
    const questions = qs().map((q, i) => ({ id: q.id, q: $(`#q-${i}`).value.trim() || q.q, f: $(`#f-${i}`).value.trim() || formOf(q), t: $(`#t-${i}`).value.trim() || q.t }));
    const n = q => formOf(q).split('{').length; if (questions.some((q, i) => n(q) !== n(qs()[i]))) return toast('빈칸 {중괄호}의 개수는 그대로 두어 주세요', true);
    await upd({ questions, qv: 2 }, '질문을 저장했어요'); await saveIntro();
  });
  on('#bk', 'onclick', backup);
  on('#ny', 'onclick', newYear);
  on('#rm', 'onclick', async () => {
    const w = `${S.y} 지우기`;
    if (!await ask(`${S.y}학년도의 학생 글을 모두 지워요.\n소개장은 남아요. 맞춤법 앱의 기록은 그 앱에서 지워요. 되돌릴 수 없으니 백업을 먼저 받아 주세요.\n지우려면 아래에 "${w}"라고 적어 주세요.`, { ok: '모두 지우기', danger: true, type: w })) return;
    const names = await ask('학생 명단도 지울까요?\n명단은 맞춤법 앱과 같이 써요. 지우면 학생들이 두 앱에 다시 등록해야 해요.', { ok: '명단도 지우기', no: '명단은 두기', danger: true });
    const refs = [...(names ? S.all.map(p => at.person(S.y, p.key)) : []), ...Object.keys(S.ans).map(i => F.doc(at.answers(S.y), i)), at.shared(S.y), at.picks(S.y)];
    await F.updateDoc(at.year(S.y), { closed: true, showAnswers: false });
    // 소개장 문장은 남기되 누가 썼는지는 지움
    const keep = Object.fromEntries(Object.entries(S.picks).map(([k, L]) => [k, L.map((p, i) => ({ id: `kept${i}`, t: p.t }))]));
    for (let i = 0; i < refs.length; i += 400) { const bt = F.writeBatch(db); refs.slice(i, i + 400).forEach(r => bt.delete(r)); await bt.commit(); }
    if (names) for (let i = 0, L = Object.keys(S.slots); i < L.length; i += 400) { const bt = F.writeBatch(db); L.slice(i, i + 400).forEach(k => bt.update(at.slot(S.y, k), { gen: F.increment(1), joined: false })); await bt.commit(); }
    S.picks = keep; await saveIntro(); draw(); toast('지웠어요. 소개장은 남아 있어요.');
  });
  on('#ck', 'onclick', check);
}
function backup() {
  const d = { app: 'bokclass', schema: 1, year: S.y, settings: S.year, students: S.all.map(p => ({ grade: p.g, class: p.c, number: p.n, name: p.name, answers: Object.fromEntries(qs().map(q => [q.id, of(p.key, q.id)?.text || ''])) })), intro: introDoc() };
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(d, null, 1)], { type: 'application/json' }));
  a.download = `선생님소개_${S.y}학년도_백업.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); toast('백업 파일을 받았어요');
}

/* ---------- 설치 점검: 실제 Firebase에서 규칙이 막아야 할 것을 막는지 확인 ---------- */
export async function check() {
  const y = '1000', out = $('#ckr'), R = [], stamp = Date.now();
  const line = (ok, t) => { R.push(ok); out.insertAdjacentHTML('beforeend', `<p style="margin:8px 0"><b style="color:${ok ? 'var(--b)' : 'var(--r)'}">${ok ? '통과' : '문제'}</b> ${esc(t)}</p>`); };
  const can = async (t, f) => { try { await f(); line(true, t); } catch (x) { line(false, `${t} (${x.code || x.message})`); } };
  const cannot = async (t, f) => { try { await f(); line(false, t); } catch (x) { line(x.code === 'permission-denied', t + (x.code === 'permission-denied' ? '' : ` (${x.code || x.message})`)); } };
  out.innerHTML = '<p>점검하는 중이에요…</p>'; $('#ck').disabled = true;
  const app2 = initializeApp(firebaseConfig, 'check' + stamp), au = A.initializeAuth(app2, { persistence: A.inMemoryPersistence }), d2 = F.initializeFirestore(app2, { experimentalAutoDetectLongPolling: true });
  const k1 = keyOf(1, 1, 1), k2 = keyOf(1, 1, 2), gen = stamp % 1e9, who = n => ({ name: '점검학생', g: 1, c: 1, n, at: F.serverTimestamp() });
  const D = p => F.doc(d2, p), put = (k, q, text, x = {}) => F.setDoc(D(`years/${y}/answers/${k}_${q}`), { key: k, q, text, b: [text], hidden: false, at: F.serverTimestamp(), ...x });
  const T = '점검용으로 쓴 글이에요. 서른 글자를 넘기려고 조금 더 길게 적어 둡니다.';
  try {
    const bt = F.writeBatch(db);
    bt.set(at.year(y), { year: y, className: '점검', questions: QUESTIONS, notice: '', min: 20, showAnswers: false, showNames: false, schema: 1 });
    bt.set(at.slot(y, k2), { gen: 0, joined: true }); bt.set(at.person(y, k2), who(2));
    bt.set(at.answer(y, k2, 'q1'), { key: k2, q: 'q1', text: T, hidden: false, at: F.serverTimestamp() });
    bt.set(at.shared(y), { items: {} }); await bt.commit();
    await can('학생이 비번을 정하고 들어온다', () => A.createUserWithEmailAndPassword(au, mailOf(k1, y, gen), passOf('1234')));
    await cannot('다른 번호로는 등록할 수 없다', () => F.setDoc(D(`years/${y}/slots/${keyOf(1, 1, 3)}`), { gen, joined: true }));
    await can('학년, 반, 번호, 이름이 선생님 명단에 등록된다', async () => { await F.setDoc(D(`years/${y}/slots/${k1}`), { gen, joined: true }); await F.setDoc(D(`years/${y}/roster/${k1}`), who(1)); });
    await cannot('등록한 이름을 학생이 바꾸지 못한다', () => F.updateDoc(D(`years/${y}/roster/${k1}`), { name: '다른이름' }));
    await cannot('다른 학생의 이름은 못 본다', () => F.getDoc(D(`years/${y}/roster/${k2}`)));
    await can('자기 글을 저장한다', () => put(k1, 'q1', T));
    await can('자기 글을 다시 읽는다', () => F.getDocs(F.query(F.collection(d2, `years/${y}/answers`), F.where('key', '==', k1))));
    await cannot('다른 학생의 글은 못 읽는다', () => F.getDoc(D(`years/${y}/answers/${k2}_q1`)));
    await cannot('전체 글을 한꺼번에 못 읽는다', () => F.getDocs(F.collection(d2, `years/${y}/answers`)));
    await cannot('다른 학생 이름으로 못 쓴다', () => put(k2, 'q2', T));
    await cannot('2줄이 안 되면 저장되지 않는다', () => put(k1, 'q2', '짧은 글'));
    await cannot('학생은 명단을 한꺼번에 못 본다', () => F.getDocs(F.collection(d2, `years/${y}/roster`)));
    await cannot('공개 전에는 전체 공개본을 못 본다', () => F.getDoc(D(`years/${y}/shared/all`)));
    await cannot('학생은 설정을 못 바꾼다', () => F.updateDoc(D(`years/${y}`), { closed: true }));
    await F.updateDoc(at.year(y), { showAnswers: true });
    await can('공개하면 전체 공개본이 보인다', () => F.getDoc(D(`years/${y}/shared/all`)));
    await F.updateDoc(at.year(y), { closed: true });
    await cannot('닫은 뒤에는 못 쓴다', () => put(k1, 'q3', T));
    await F.updateDoc(at.slot(y, k1), { gen: F.increment(1), joined: false });
    await cannot('비번을 초기화하면 예전 비번으로는 못 읽는다', () => F.getDoc(D(`years/${y}`)));
    await au.currentUser.delete().catch(() => {}); const tid = `chk${stamp % 1e9}`;
    await A.createUserWithEmailAndPassword(au, `t.${tid}.aaaaaa@bokclass.app`, 'chk' + crypto.randomUUID());
    await cannot('연결하지 않은 선생님 아이디로는 명단을 못 본다', () => F.getDocs(F.collection(d2, `years/${y}/roster`)));
    await F.setDoc(at.teacher(tid), { uid: au.currentUser.uid, n: 'aaaaaa' });
    try { await can('선생님 아이디로 들어오면 명단을 본다', () => F.getDocs(F.collection(d2, `years/${y}/roster`))); } finally { await F.deleteDoc(at.teacher(tid)); }
  } catch (x) { line(false, errMsg(x)); }
  finally {
    try { await au.currentUser?.delete(); } catch { /* 시험 계정이 남아도 쓸 수 있는 것은 없음 */ }
    try { const bt = F.writeBatch(db); (await F.getDocs(at.answers(y))).forEach(d => bt.delete(d.ref)); for (const c of [at.roster(y), at.slots(y)]) (await F.getDocs(c)).forEach(d => bt.delete(d.ref)); bt.delete(at.shared(y)); bt.delete(at.year(y)); await bt.commit(); } catch (x) { line(false, '시험 자료 지우기: ' + errMsg(x)); }
    const ok = R.length === 19 && R.every(Boolean);
    out.insertAdjacentHTML('beforeend', `<p class="warn"><b>${ok ? '모두 통과했어요. 써도 좋아요.' : '문제가 있어요. 학생에게 나눠 주지 말고, 이 화면을 찍어 알려 주세요.'}</b></p>`);
    if ($('#ck')) $('#ck').disabled = false;
  }
}
