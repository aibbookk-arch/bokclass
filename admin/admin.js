import { $, esc, A, F, auth, db, at, ready, firebaseConfig, initializeApp, whenAuth, keyOf, cleanName, mailOf, passOf, toast, ask, errMsg, schoolYear, QUESTIONS, NOTICE, introHTML } from '../shared/app.js?v=5';
import { readXlsx, rosterFrom } from '../shared/xlsx.js?v=5';
const m = $('#m');
const S = { tab: 'list', mode: 'q', who: 0, q: 'q1', roster: [], ans: {}, picks: {}, offs: [] };
const run = fn => async (...a) => { try { await fn(...a); } catch (x) { console.error(x); toast(errMsg(x), true); } };
const qs = () => S.year.questions;
const of = (k, q) => S.ans[`${k}_${q}`];
const count = k => qs().filter(q => of(k, q.id)).length;
const nameOf = k => S.roster.find(p => p.key === k)?.name || '(명단에 없음)';

/* ---------- 시작 ---------- */
(async () => {
  if (!ready) { m.innerHTML = '<h1>설치 중이에요</h1><p>config.js에 Firebase 연결 정보를 먼저 넣어 주세요.</p>'; return; }
  await whenAuth(); start();
})();
const start = run(async () => {
  $('#out').hidden = !auth.currentUser;
  if (!auth.currentUser) {
    m.innerHTML = '<h1>선생님만 들어올 수 있어요</h1><p style="margin:14px 0 20px">설치할 때 쓴 구글 계정으로 로그인해 주세요.</p><button class="btn pri" id="g">구글로 로그인</button>';
    $('#g').onclick = run(async () => { await A.signInWithPopup(auth, new A.GoogleAuthProvider()); start(); }); return;
  }
  const a = await F.getDoc(at.admin());
  if (!a.exists()) {
    m.innerHTML = `<h1>관리자를 정해요</h1><p style="margin:14px 0 20px"><b>${esc(auth.currentUser.email)}</b> 계정이 관리자가 돼요. 이 계정만 학생 글을 볼 수 있고, 나중에 이 화면에서 바꿀 수 없어요.</p><button class="btn pri" id="ok">이 계정을 관리자로 정하기</button>`;
    $('#ok').onclick = run(async () => {
      const ok = $('#ok'); ok.disabled = true; ok.textContent = '등록하고 있어요…';
      // 이미 등록됐으면(두 번 누름) 거절되므로, 거절돼도 start가 다시 확인함
      try { await F.setDoc(at.admin(), { uid: auth.currentUser.uid, at: F.serverTimestamp() }); }
      catch (x) { if (!(await F.getDoc(at.admin())).exists()) { ok.disabled = false; ok.textContent = '이 계정을 관리자로 정하기'; throw x; } }
      start();
    }); return;
  }
  if (a.data().uid !== auth.currentUser.uid) { m.innerHTML = '<h1>관리자 계정이 아니에요</h1><p>처음에 정한 구글 계정으로 다시 로그인해 주세요.</p>'; return; }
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
  S.now = now.year; await openYear(now.year);
});
$('#out').onclick = async () => { S.offs.forEach(f => f()); await A.signOut(auth); location.reload(); };

async function makeYear(y, from) {
  const b = F.writeBatch(db);
  b.set(at.year(y), { year: y, className: from?.className || '', questions: from?.questions || QUESTIONS, notice: from?.notice || NOTICE, min: from?.min || 40, open: false, showAnswers: false, showNames: false, schema: 1 });
  if (from) b.update(at.year(from.year), { open: false });
  b.set(at.now(), { year: y, schema: 1 }); await b.commit();
}
async function openYear(y) {
  S.offs.forEach(f => f()); S.offs = []; S.y = y; S.roster = []; S.ans = {}; S.picks = {}; S.year = null; S.intro = null; S.who = 0;
  S.years = (await F.getDocs(F.collection(db, 'years'))).docs.map(d => d.id).filter(i => i !== '1000').sort().reverse();
  S.picks = (await F.getDoc(at.picks(y))).data()?.p || {};
  S.intro = (await F.getDoc(at.intro(y))).data() || { public: false, teacher: '' };
  const bad = x => toast(errMsg(x), true);
  S.offs.push(
    F.onSnapshot(at.year(y), d => { S.year = d.data(); live(); }, bad),
    F.onSnapshot(at.roster(y), r => { S.roster = r.docs.map(d => ({ key: d.id, ...d.data() })).sort((a, b) => a.n - b.n); live(); }, bad),
    F.onSnapshot(at.answers(y), r => { S.ans = Object.fromEntries(r.docs.map(d => [d.id, d.data()])); live(); }, bad));
}
// 글을 고치는 화면에서는 새 글이 들어와도 다시 그리지 않음
function live() { if (S.year && !(['set', 'intro'].includes(S.tab) && $('#tabs')) && !m.contains(document.activeElement?.closest('textarea,input'))) draw(); }

/* ---------- 틀 ---------- */
function draw() {
  $('#yr').textContent = `${S.y}학년도 ${S.year.className}`;
  const T = [['list', '명단과 진행'], ['ans', '답 보기'], ['intro', '소개장'], ['set', '설정']];
  m.innerHTML = `<div class="tabs" id="tabs">${T.map(([k, n]) => `<button class="btn ${S.tab === k ? 'on' : ''}" data-t="${k}">${n}</button>`).join('')}
    <a class="btn" href="./spelling/">맞춤법</a><span class="grow"></span><select id="ysel" aria-label="학년도">${S.years.map(y => `<option ${y === S.y ? 'selected' : ''} value="${y}">${y}학년도</option>`).join('')}</select></div>
    ${S.y !== S.now ? '<p class="warn">지난 학년도예요. 보기와 소개장 관리만 할 수 있어요.</p>' : ''}<div id="b"></div>`;
  $('#tabs').querySelectorAll('[data-t]').forEach(b => b.onclick = () => { S.tab = b.dataset.t; S.xmsg = ''; draw(); });
  $('#ysel').onchange = run(e => openYear(e.target.value));
  ({ list: tabList, ans: tabAns, intro: tabIntro, set: tabSet })[S.tab]($('#b'));
}
const on = (sel, ev, fn) => $('#b').querySelectorAll(sel).forEach(e => e[ev] = run(() => fn(e)));

/* ---------- 명단과 진행 ---------- */
function tabList(b) {
  const full = S.roster.filter(p => count(p.key) === qs().length).length, cur = S.y === S.now;
  b.innerHTML = `${cur ? `<div class="card row"><div class="grow"><h2>${S.year.open ? '지금 쓰는 중이에요' : '아직 닫혀 있어요'}</h2><p class="mut" style="margin:4px 0 0">${S.year.open ? '학생이 글을 쓰고 고칠 수 있어요.' : '열기를 누르면 학생이 쓸 수 있어요.'}</p></div><button class="btn ${S.year.open ? '' : 'pri'}" id="open">${S.year.open ? '쓰기 닫기' : '쓰기 열기'}</button></div>` : ''}
    <h2 style="margin:26px 0 10px">${S.roster.length}명 중 ${full}명 완성</h2>
    ${S.roster.map(p => `<div class="ros"><b>${esc(p.name)}</b><div class="meter"><i style="width:${count(p.key) / qs().length * 100}%"></i></div><span>${count(p.key)}/${qs().length}</span><div class="row"><button class="btn sm" data-see="${p.key}">글 보기</button><button class="btn sm" data-reset="${p.key}" ${p.joined ? '' : 'disabled'}>${p.joined ? '비번 초기화' : '아직 안 들어옴'}</button>${cur ? `<button class="btn sm" data-del="${p.key}">빼기</button>` : ''}</div></div>`).join('') || '<p class="mut">명단을 넣으면 학생이 들어올 수 있어요.</p>'}
    ${cur ? `<div class="card" style="margin-top:26px"><h2>엑셀로 명단 넣기</h2><p style="margin-top:8px">기준 엑셀에 이름을 채워 올리면 바로 들어가요. 이미 있는 학생의 글과 비번은 그대로예요.</p><div class="row"><a class="btn" href="./roster.xlsx?v=5" download="명단_기준.xlsx">기준 엑셀 받기</a><button class="btn pri" id="xup" ${S.xbusy ? 'disabled' : ''}>엑셀 올리기</button><input type="file" id="xf" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" hidden></div><p id="xmsg" role="status" style="margin:12px 0 0" class="${S.xmsg ? 'warn' : ''}">${esc(S.xmsg || (S.xbusy ? '명단을 넣는 중이에요…' : ''))}</p></div>
    <div class="card"><h2>직접 적어 넣기</h2><p style="margin-top:8px">한 줄에 한 명씩 붙여넣어요. 이미 있는 이름은 그대로 둬요. 이름이 같으면 뒤에 번호를 붙여요. 예: 김하늘3</p><textarea id="names" rows="6" aria-label="학생 이름"></textarea><div class="row" style="margin-top:12px"><button class="btn pri" id="add">명단에 넣기</button></div></div>` : ''}`;
  on('#open', 'onclick', async () => {
    if (!S.year.open && !S.roster.length) return toast('명단을 먼저 넣어 주세요', true);
    const o = !S.year.open; await F.updateDoc(at.year(S.y), { open: o }); toast(o ? '열었어요' : '닫았어요');
  });
  on('#add', 'onclick', async () => {
    const raw = $('#names').value.split(/[\n,\t]+/).map(cleanName).filter(Boolean), L = [...new Set(raw)];
    if (raw.length !== L.length) return toast('같은 이름이 두 번 있어요. 뒤에 번호를 붙여 주세요.', true);
    if (!L.length) return toast('이름을 적어 주세요', true);
    const bt = F.writeBatch(db); let n = 0, base = Math.max(0, ...S.roster.map(p => p.n));
    for (const name of L) { const key = await keyOf(name); if (S.roster.some(p => p.key === key)) continue; bt.set(at.person(S.y, key), { name, n: ++base, gen: 0, joined: false }); n++; }
    await bt.commit(); document.activeElement?.blur(); $('#names').value = ''; draw(); toast(`${n}명을 넣었어요`);
  });
  on('#xup', 'onclick', () => $('#xf').click());
  on('#xf', 'onchange', async e => {
    const f = e.files[0], y = S.y; if (!f || S.xbusy) return;
    // 안내 문구는 S에 두어서, 그사이 화면이 새로 그려져도 남음
    S.xbusy = true; S.xmsg = ''; draw();
    try {
      const r = await addList(y, rosterFrom(await readXlsx(f), cleanName));
      S.xmsg = `${r.add}명을 새로 넣었어요.${r.same ? ` ${r.same}명은 이미 있어서 그대로 뒀어요.` : ''}${r.gone.length ? ` 엑셀에 없는 학생: ${r.gone.join(', ')}. 전학 갔으면 위에서 빼 주세요.` : ''}`;
      toast(`${r.add}명을 넣었어요`);
    } catch (x) { console.error(x); S.xmsg = `넣지 않았어요. ${x.say || errMsg(x)}`; }
    finally { S.xbusy = false; if (S.tab === 'list') draw(); }
  });
  on('[data-see]', 'onclick', e => { S.tab = 'ans'; S.mode = 'p'; S.who = S.roster.findIndex(p => p.key === e.dataset.see); draw(); });
  on('[data-reset]', 'onclick', async e => {
    const p = S.roster.find(x => x.key === e.dataset.reset);
    if (!await ask(`${p.name} 학생의 비번을 초기화할까요?\n쓴 글은 그대로 남고, 다음에 들어올 때 새 비번을 정해요.`, { ok: '초기화' })) return;
    await F.updateDoc(at.person(S.y, p.key), { gen: p.gen + 1, joined: false }); toast('초기화했어요');
  });
  on('[data-del]', 'onclick', async e => {
    const p = S.roster.find(x => x.key === e.dataset.del), n = count(p.key);
    if (!await ask(`${p.name} 학생을 명단에서 뺄까요?\n${n ? `쓴 글 ${n}개와 ` : ''}맞춤법 기록도 함께 지워지고 되돌릴 수 없어요.`, { ok: '빼기', danger: true })) return;
    const bt = F.writeBatch(db); qs().forEach(q => of(p.key, q.id) && bt.delete(at.answer(S.y, p.key, q.id))); bt.delete(at.spell(S.y, p.key)); bt.delete(at.person(S.y, p.key)); await bt.commit(); toast('뺐어요');
  });
}

// 엑셀 명단: 새 학생만 더하고, 이미 있는 학생은 번호만 맞춤
async function addList(y, L) {
  const have = new Map(S.roster.map(p => [p.key, p])), bt = F.writeBatch(db), seen = new Set();
  let add = 0, last = Math.max(0, ...S.roster.map(p => p.n), ...L.map(p => p.n || 0));
  for (const p of L) {
    const key = await keyOf(p.name), old = have.get(key); seen.add(key);
    if (!old) { bt.set(at.person(y, key), { name: p.name, n: p.n ?? ++last, gen: 0, joined: false }); add++; }
    else if (p.n && old.n !== p.n) bt.update(at.person(y, key), { n: p.n });
  }
  await bt.commit();
  return { add, same: L.length - add, gone: S.roster.filter(p => !seen.has(p.key)).map(p => p.name) };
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
  if (!S.roster.length) body = '<p class="mut">명단이 비어 있어요.</p>';
  else if (S.mode === 'q') { const q = qs().find(x => x.id === S.q); body = `<div class="row" style="margin-bottom:18px">${qs().map((x, i) => `<button class="btn sm ${x.id === S.q ? 'on' : ''}" data-q="${x.id}">${i + 1}</button>`).join('')}</div><h2 style="margin-bottom:14px">${esc(q.q)}</h2><div class="ans">${S.roster.filter(r => of(r.key, q.id)).map(r => card(r.key, q, r.name)).join('') || '<p class="mut">아직 쓴 글이 없어요.</p>'}</div>`; }
  else if (S.mode === 'p') body = `<div class="row" style="margin-bottom:18px"><button class="btn sm" data-mv="-1">이전</button><select id="who" aria-label="학생">${S.roster.map((r, i) => `<option value="${i}" ${i === S.who ? 'selected' : ''}>${esc(r.name)} (${count(r.key)}/${qs().length})</option>`).join('')}</select><button class="btn sm" data-mv="1">다음</button><button class="btn sm" id="pr1">이 학생 인쇄</button></div><h2 style="margin-bottom:14px">${esc(p.name)}</h2><div class="ans">${qs().map((q, i) => card(p.key, q, `${i + 1}. ${q.q}`)).join('')}</div>`;
  else body = S.roster.map(r => `<h2 style="margin:26px 0 12px">${esc(r.name)} <span class="mut">${count(r.key)}/${qs().length}</span></h2><div class="ans">${qs().map((q, i) => card(r.key, q, `${i + 1}. ${q.q}`)).join('')}</div>`).join('');
  b.innerHTML = `<div class="row" style="margin-bottom:18px">${M.map(([k, n]) => `<button class="btn sm ${S.mode === k ? 'on' : ''}" data-m="${k}">${n}</button>`).join('')}<span class="grow"></span><button class="btn sm" id="prall">학생별로 전체 인쇄</button></div>${body}`;
  on('[data-m]', 'onclick', e => { S.mode = e.dataset.m; draw(); });
  on('[data-q]', 'onclick', e => { S.q = e.dataset.q; draw(); });
  on('[data-mv]', 'onclick', e => { S.who = (S.who + +e.dataset.mv + S.roster.length) % S.roster.length; draw(); });
  on('#who', 'onchange', e => { S.who = +e.value; draw(); });
  on('#pr1', 'onclick', () => print(sheet(p))); on('#prall', 'onclick', () => print(S.roster.map(sheet).join('')));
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
    else { if (a.hidden) return toast('숨긴 글은 넣을 수 없어요', true); if (L.length >= 3) return toast('질문마다 3개까지 넣을 수 있어요', true); await setPicks(a.q, [...L, { id, t: a.text }]); }
    draw(); toast('소개장에 반영했어요');
  });
}
const sheet = p => `<div class="pg"><h2 style="margin-bottom:12px">${esc(p.name)} <span class="mut">${esc(S.y)}학년도 ${esc(S.year.className)}</span></h2>${qs().map((q, i) => `<section><h3 style="font-size:14pt">${i + 1}. ${esc(q.q)}</h3><p class="hand" style="font-size:14pt;margin:2px 0">${esc(of(p.key, q.id)?.text || '')}</p></section>`).join('')}</div>`;
function print(html, one) {
  const box = $('#print'); box.innerHTML = html;
  if (one) {                                   // 글이 많으면 읽을 수 있는 크기까지만 줄여 A4 한 장에 맞춤
    box.className = 'paper measure';
    const el = box.firstElementChild; let z = 1; el.style.zoom = 1;
    while (z > .7 && el.getBoundingClientRect().height > 1035) { z -= .02; el.style.zoom = z; }
    if (el.getBoundingClientRect().height > 1035) toast('글이 많아서 두 장으로 나와요. 고른 글을 줄이면 한 장이 돼요.', true);
    box.className = 'paper';
  } else box.className = ''; document.body.classList.add('printing');
  addEventListener('afterprint', () => document.body.classList.remove('printing'), { once: true });
  setTimeout(() => window.print(), 60);
}

/* ---------- 소개장 ---------- */
const introDoc = () => ({ year: S.y, className: S.year.className, teacher: S.intro.teacher || '', public: !!S.intro.public, questions: qs().map(({ id, q, t }) => ({ id, q, t: t || q })), blocks: Object.fromEntries(Object.entries(S.picks).map(([k, L]) => [k, L.map(p => p.t)])) });
// 소개장에는 고른 문장만 넣고, 누가 썼는지는 private 에만 둠
async function saveIntro() { const bt = F.writeBatch(db); bt.set(at.picks(S.y), { p: S.picks }); bt.set(at.intro(S.y), introDoc()); await bt.commit(); }
async function setPicks(q, L) { S.picks = { ...S.picks, [q]: L }; await saveIntro(); }
function tabIntro(b) {
  const n = Object.values(S.picks).flat().length;
  b.innerHTML = `<div class="card row"><div class="grow"><h2>${S.intro.public ? '누구나 볼 수 있어요' : '아직 나만 보여요'}</h2><p class="mut" style="margin:4px 0 0">${S.intro.public ? '첫 화면의 소개장 보기에서 열려요.' : '공개하면 새 학생들이 로그인 없이 볼 수 있어요. 친구 이름이 없는지 먼저 확인해 주세요.'}</p></div><button class="btn" id="pi">인쇄</button><button class="btn ${S.intro.public ? '' : 'pri'}" id="pub">${S.intro.public ? '소개장 공개 끄기' : '소개장 공개하기'}</button></div>
    <div class="card"><label for="tn" style="margin-top:0">선생님 성함</label><input id="tn" maxlength="20" value="${esc(S.intro.teacher || '')}">${qs().map(q => (S.picks[q.id] || []).map((p, i) => `<label for="x-${q.id}-${i}">${esc(q.t || q.q)}</label><textarea rows="2" id="x-${q.id}-${i}" data-x="${q.id}" data-j="${i}">${esc(p.t)}</textarea>`).join('')).join('')}
    ${n ? '' : '<p class="mut" style="margin:14px 0 0">답 보기에서 글을 골라 넣으면 여기에 나와요.</p>'}<div class="row" style="margin-top:14px"><button class="btn pri" id="si">고친 내용 저장</button></div></div>${introHTML(introDoc())}`;
  on('#si', 'onclick', async () => { S.intro.teacher = $('#tn').value.trim().replace(/\s*선생님$/, ''); $('#b').querySelectorAll('[data-x]').forEach(t => { S.picks[t.dataset.x][+t.dataset.j].t = t.value.trim(); }); await saveIntro(); draw(); toast('저장했어요'); });
  on('#pi', 'onclick', () => print(introHTML(introDoc()), true));
  on('#pub', 'onclick', async () => {
    if (!S.intro.public && !n) return toast('소개장에 넣을 글을 먼저 골라 주세요', true);
    if (!S.intro.public && !await ask('소개장을 누구나 볼 수 있게 공개할까요?', { ok: '공개하기' })) return;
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
  b.innerHTML = `<div class="card"><h2>학생에게 전체 글 공개</h2><p style="margin:8px 0">${y.showAnswers ? `지금 공개 중이에요. 이름은 ${y.showNames ? '보여요' : '가려져 있어요'}. 공개한 뒤에 쓰거나 고친 글은 다시 공개해야 보여요.` : '지금은 선생님만 볼 수 있어요. 숨긴 글은 공개해도 보이지 않아요.'}</p><label class="check"><input type="checkbox" id="nm" ${y.showNames ? 'checked' : ''}>이름도 함께 보여 주기</label><div class="row"><button class="btn pri" id="pa">${y.showAnswers ? '최신 글로 다시 공개' : '전체 글 공개하기'}</button>${y.showAnswers ? '<button class="btn" id="ph">공개 끄기</button>' : ''}</div></div>
    <div class="card"><h2>반과 글자 수</h2><label for="cn">학년과 반</label><input id="cn" maxlength="30" value="${esc(y.className)}" placeholder="예: 6학년 7반"><label for="mn">2줄로 볼 글자 수</label><input id="mn" type="number" min="10" max="150" value="${y.min}"><label for="nt">쓰기 전 안내문</label><textarea id="nt" rows="12">${esc(y.notice)}</textarea><div class="row" style="margin-top:14px"><button class="btn pri" id="sv">저장</button></div></div>
    <details class="card"><summary style="font:24px 'Do Hyeon',sans-serif;cursor:pointer">질문 바꾸기</summary><p class="mut" style="margin-top:10px">학생이 쓰기 시작한 뒤에는 뜻이 달라지게 바꾸지 말아 주세요.</p>${qs().map((q, i) => `<div class="qed"><label for="q-${i}">${i + 1}번 질문</label><input id="q-${i}" maxlength="60" value="${esc(q.q)}"><label for="s-${i}">시작하는 말</label><input id="s-${i}" maxlength="40" value="${esc(q.s)}"><label for="h-${i}">도움 질문</label><input id="h-${i}" maxlength="100" value="${esc(q.h)}"><label for="t-${i}">소개장 제목</label><input id="t-${i}" maxlength="30" value="${esc(q.t)}"></div>`).join('')}<div class="row" style="margin-top:14px"><button class="btn pri" id="sq">질문 저장</button></div></details>
    <div class="card"><h2>백업과 새 학년도</h2><p style="margin:8px 0 14px">백업 파일에는 학생 이름과 글이 들어 있어요. 안전한 곳에 보관해 주세요.</p><div class="row"><button class="btn" id="bk">백업 파일 받기</button>${cur ? `<button class="btn" id="ny">${+S.y + 1}학년도 만들기</button>` : ''}<button class="btn" id="rm">학생 이름과 글 지우기</button></div></div>
    <div class="card"><h2>설치 점검</h2><p style="margin:8px 0 14px">시험용 학생 두 명으로 저장과 잠금이 제대로 되는지 확인하고, 끝나면 지워요. 설치한 날 한 번 눌러 주세요.</p><button class="btn" id="ck">점검하기</button><div id="ckr" role="status"></div></div>`;
  const upd = (d, msg) => F.updateDoc(at.year(S.y), d).then(() => { Object.assign(S.year, d); draw(); toast(msg); });
  on('#pa', 'onclick', async () => {
    const n = $('#nm').checked;
    if (!await ask(`반 학생 모두가 전체 글을 볼 수 있게 할까요?\n이름은 ${n ? '함께 보여요' : '보이지 않아요'}.`, { ok: '공개하기' })) return;
    await publish(n); Object.assign(S.year, { showAnswers: true, showNames: n }); draw(); toast('공개했어요');
  });
  on('#ph', 'onclick', () => upd({ showAnswers: false }, '공개를 껐어요'));
  on('#sv', 'onclick', async () => {
    const min = Math.min(150, Math.max(10, +$('#mn').value || 40));
    await upd({ className: $('#cn').value.trim(), min, notice: $('#nt').value.trim() || NOTICE }, '저장했어요'); await saveIntro();
  });
  on('#sq', 'onclick', async () => {
    const questions = qs().map((q, i) => ({ id: q.id, q: $(`#q-${i}`).value.trim() || q.q, s: $(`#s-${i}`).value.trim(), h: $(`#h-${i}`).value.trim(), t: $(`#t-${i}`).value.trim() || q.t }));
    await upd({ questions }, '질문을 저장했어요'); await saveIntro();
  });
  on('#bk', 'onclick', backup);
  on('#ny', 'onclick', async () => {
    const n = String(+S.y + 1);
    if (!await ask(`${n}학년도를 만들까요?\n${S.y}학년도는 닫히고, 질문은 복사되고, 명단은 새로 넣어요. 지난 글은 그대로 볼 수 있어요.`, { ok: '만들기' })) return;
    await makeYear(n, S.year); S.now = n; S.tab = 'list'; await openYear(n); toast(`${n}학년도를 만들었어요`);
  });
  on('#rm', 'onclick', async () => {
    const w = `${S.y} 지우기`;
    if (!await ask(`${S.y}학년도의 학생 이름과 글, 맞춤법 기록을 모두 지워요.\n소개장은 남아요. 되돌릴 수 없으니 백업을 먼저 받아 주세요.\n지우려면 아래에 "${w}"라고 적어 주세요.`, { ok: '모두 지우기', danger: true, type: w })) return;
    const more = []; for (const c of [at.spells(S.y), at.games(S.y)]) (await F.getDocs(c)).forEach(d => more.push(d.ref));
    for (const r of (await F.getDocs(at.rooms(S.y))).docs) { (await F.getDocs(at.roomAnss(S.y, r.id))).forEach(d => more.push(d.ref)); more.push(r.ref); }
    const refs = [...more, at.rank(S.y), ...S.roster.map(p => at.person(S.y, p.key)), ...Object.keys(S.ans).map(i => F.doc(at.answers(S.y), i)), at.shared(S.y), at.picks(S.y)];
    await F.updateDoc(at.year(S.y), { open: false, showAnswers: false });
    // 소개장 문장은 남기되 누가 썼는지는 지움
    const keep = Object.fromEntries(Object.entries(S.picks).map(([k, L]) => [k, L.map((p, i) => ({ id: `kept${i}`, t: p.t }))]));
    for (let i = 0; i < refs.length; i += 400) { const bt = F.writeBatch(db); refs.slice(i, i + 400).forEach(r => bt.delete(r)); await bt.commit(); }
    S.picks = keep; await saveIntro(); draw(); toast('지웠어요. 소개장은 남아 있어요.');
  });
  on('#ck', 'onclick', check);
}
async function backup() {
  const sp = Object.fromEntries((await F.getDocs(at.spells(S.y))).docs.map(d => [d.id, d.data()])), games = (await F.getDocs(at.games(S.y))).docs.map(d => ({ id: d.id, ...d.data() }));
  const d = { app: 'bokclass', schema: 1, year: S.y, settings: S.year, students: S.roster.map(p => ({ name: p.name, answers: Object.fromEntries(qs().map(q => [q.id, of(p.key, q.id)?.text || ''])), spelling: sp[p.key] || null })), spellingGames: games, intro: introDoc() };
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(d, null, 1)], { type: 'application/json' }));
  a.download = `배움터_${S.y}학년도_백업.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); toast('백업 파일을 받았어요');
}

/* ---------- 설치 점검: 실제 Firebase에서 규칙이 막아야 할 것을 막는지 확인 ---------- */
export async function check() {
  const y = '1000', out = $('#ckr'), R = [], stamp = Date.now();
  const line = (ok, t) => { R.push(ok); out.insertAdjacentHTML('beforeend', `<p style="margin:8px 0"><b style="color:${ok ? 'var(--b)' : 'var(--r)'}">${ok ? '통과' : '문제'}</b> ${esc(t)}</p>`); };
  const can = async (t, f) => { try { await f(); line(true, t); } catch (x) { line(false, `${t} (${x.code || x.message})`); } };
  const cannot = async (t, f) => { try { await f(); line(false, t); } catch (x) { line(x.code === 'permission-denied', t + (x.code === 'permission-denied' ? '' : ` (${x.code || x.message})`)); } };
  out.innerHTML = '<p>점검하는 중이에요…</p>'; $('#ck').disabled = true;
  const app2 = initializeApp(firebaseConfig, 'check' + stamp), au = A.initializeAuth(app2, { persistence: A.inMemoryPersistence }), d2 = F.initializeFirestore(app2, { experimentalAutoDetectLongPolling: true });
  const [k1, k2] = await Promise.all([keyOf('점검1' + stamp), keyOf('점검2' + stamp)]);
  const D = p => F.doc(d2, p), put = (k, q, text, x = {}) => F.setDoc(D(`years/${y}/answers/${k}_${q}`), { key: k, q, text, hidden: false, at: F.serverTimestamp(), ...x });
  const T = '점검용으로 쓴 글이에요. 서른 글자를 넘기려고 조금 더 길게 적어 둡니다.';
  try {
    const bt = F.writeBatch(db);
    bt.set(at.year(y), { year: y, className: '점검', questions: QUESTIONS, notice: '', min: 20, open: true, showAnswers: false, showNames: false, schema: 1 });
    [k1, k2].forEach((k, n) => bt.set(at.person(y, k), { name: '점검', n, gen: 0, joined: false }));
    bt.set(at.answer(y, k2, 'q1'), { key: k2, q: 'q1', text: T, hidden: false, at: F.serverTimestamp() });
    bt.set(at.shared(y), { items: {} }); await bt.commit();
    await can('학생이 비번을 정하고 들어온다', () => A.createUserWithEmailAndPassword(au, mailOf(k1, y, 0), passOf('1234')));
    await can('자기 글을 저장한다', () => put(k1, 'q1', T));
    await can('자기 글을 다시 읽는다', () => F.getDocs(F.query(F.collection(d2, `years/${y}/answers`), F.where('key', '==', k1))));
    await cannot('다른 학생의 글은 못 읽는다', () => F.getDoc(D(`years/${y}/answers/${k2}_q1`)));
    await cannot('전체 글을 한꺼번에 못 읽는다', () => F.getDocs(F.collection(d2, `years/${y}/answers`)));
    await cannot('다른 학생 이름으로 못 쓴다', () => put(k2, 'q2', T));
    await cannot('2줄이 안 되면 저장되지 않는다', () => put(k1, 'q2', '짧은 글'));
    await cannot('올해가 아닌 명단은 못 본다', () => F.getDocs(F.collection(d2, `years/${y}/roster`)));
    await cannot('공개 전에는 전체 공개본을 못 본다', () => F.getDoc(D(`years/${y}/shared/all`)));
    await cannot('학생은 설정을 못 바꾼다', () => F.updateDoc(D(`years/${y}`), { open: false }));
    await F.updateDoc(at.year(y), { showAnswers: true });
    await can('공개하면 전체 공개본이 보인다', () => F.getDoc(D(`years/${y}/shared/all`)));
    await F.updateDoc(at.year(y), { open: false });
    await cannot('닫은 뒤에는 못 쓴다', () => put(k1, 'q3', T));
    // 맞춤법
    const sp = k => D(`years/${y}/spelling/${k}`), an = k => D(`years/${y}/rooms/1111/ans/${k}`), room = d => F.setDoc(at.room(y, '1111'), { id: '1', state: 'wait', i: -1, n: 2, sec: 20, q: null, ...d });
    await F.setDoc(at.spell(y, k2), { cards: 0 }); await F.setDoc(at.game(y, '1'), { kind: 'rank' }); await room({});
    await can('맞춤법 기록을 저장하고 읽는다', async () => { await F.setDoc(sp(k1), { lv: { 1: 9 }, w: {}, t: {}, boss: {}, n: 10, ok: 9, v10: 0, start: 0, cards: F.increment(1), at: F.serverTimestamp() }, { merge: true }); await F.getDoc(sp(k1)); });
    await cannot('다른 학생의 맞춤법 기록은 못 읽는다', () => F.getDoc(sp(k2)));
    await can('접속 번호로 랭킹전에 들어온다', async () => { await F.getDoc(D(`years/${y}/rooms/1111`)); await F.setDoc(an(k1), { a: {} }); });
    await cannot('시작하기 전에는 답을 못 낸다', () => F.updateDoc(an(k1), { 'a.q0': { c: '돼', ms: 1 } }));
    await room({ state: 'q', i: 0 });
    await can('지금 문제에 답한다', () => F.updateDoc(an(k1), { 'a.q0': { c: '돼', ms: 1 } }));
    await cannot('낸 답은 못 바꾼다', () => F.updateDoc(an(k1), { 'a.q0': { c: '되', ms: 1 } }));
    await cannot('다음 문제에 미리 답하지 못한다', () => F.updateDoc(an(k1), { 'a.q1': { c: '돼', ms: 1 } }));
    await cannot('학생은 접속 번호 목록과 전체 순위를 못 본다', async () => { let open = 0; for (const c of ['rooms', 'games']) try { await F.getDocs(F.collection(d2, `years/${y}/${c}`)); open++; } catch (x) { if (x.code !== 'permission-denied') throw x; } if (!open) throw { code: 'permission-denied' }; });
    await F.updateDoc(at.person(y, k1), { gen: 1 });
    await cannot('비번을 초기화하면 예전 비번으로는 못 읽는다', () => F.getDoc(D(`years/${y}`)));
  } catch (x) { line(false, errMsg(x)); }
  finally {
    try { await au.currentUser?.delete(); } catch { /* 시험 계정이 남아도 쓸 수 있는 것은 없음 */ }
    try { const bt = F.writeBatch(db); (await F.getDocs(at.answers(y))).forEach(d => bt.delete(d.ref)); (await F.getDocs(at.roster(y))).forEach(d => bt.delete(d.ref)); (await F.getDocs(at.spells(y))).forEach(d => bt.delete(d.ref)); (await F.getDocs(at.roomAnss(y, '1111'))).forEach(d => bt.delete(d.ref)); bt.delete(at.room(y, '1111')); bt.delete(at.game(y, '1')); bt.delete(at.shared(y)); bt.delete(at.year(y)); await bt.commit(); } catch (x) { line(false, '시험 자료 지우기: ' + errMsg(x)); }
    const ok = R.length === 21 && R.every(Boolean);
    out.insertAdjacentHTML('beforeend', `<p class="warn"><b>${ok ? '모두 통과했어요. 써도 좋아요.' : '문제가 있어요. 학생에게 나눠 주지 말고, 이 화면을 찍어 알려 주세요.'}</b></p>`);
    if ($('#ck')) $('#ck').disabled = false;
  }
}
