// 설치 점검: 실제 Firebase에 시험용 방 두 개와 학생을 만들어, 두 앱의 규칙이 막아야 할 것을 막는지 확인하고 지움
import { $, esc, A, F, db, at, firebaseConfig, initializeApp, keyOf, mailOf, passOf, errMsg, QUESTIONS } from '../shared/app.js?v=16';
import { makeRoom } from '../shared/tlogin.js?v=16';
const TOTAL = 32;
export async function check() {
  const out = $('#ckr'), R = [], stamp = Date.now(), codes = [];
  const line = (ok, t) => { R.push(ok); out.insertAdjacentHTML('beforeend', `<p style="margin:8px 0"><b style="color:${ok ? 'var(--b)' : 'var(--r)'}">${ok ? '통과' : '문제'}</b> ${esc(t)}</p>`); };
  const can = async (t, f) => { try { const v = await f(); line(true, t); return v; } catch (x) { line(false, `${t} (${x.code || x.message})`); } };
  const cannot = async (t, f) => { try { await f(); line(false, t); } catch (x) { line(x.code === 'permission-denied', t + (x.code === 'permission-denied' ? '' : ` (${x.code || x.message})`)); } };
  out.innerHTML = '<p>점검하는 중이에요… 30초쯤 걸려요.</p>'; $('#ck').disabled = true;
  const person = k => { const app = initializeApp(firebaseConfig, `check${k}${stamp}`), au = A.initializeAuth(app, { persistence: A.inMemoryPersistence }), fs = F.initializeFirestore(app, { experimentalAutoDetectLongPolling: true }); return { au, fs, D: p => F.doc(fs, p), C: p => F.collection(fs, p) }; };
  const T1 = person('a'), T2 = person('b'), S = person('s'), X = person('x');
  const k1 = keyOf(1, 1, 1), k2 = keyOf(1, 1, 2), gen = 0, who = n => ({ name: '점검학생', g: 1, c: 1, n, at: F.serverTimestamp() });
  const T = '점검용으로 쓴 글이에요. 서른 글자를 넘기려고 조금 더 길게 적어 둡니다.', pw = () => 'chk' + crypto.randomUUID();
  let y, z;
  try {
    const invite = (await F.getDoc(at.invite())).data().code, base = { year: '2000', g: 1, c: 1, room: { qv: 2, questions: QUESTIONS, notice: '', min: 20 } };
    try { await makeRoom(X.au, X.fs, { ...base, invite: 'wrong', pw: pw(), tries: 0 }); line(false, '초대 코드가 틀리면 방을 못 만든다'); } catch (x) { line(!!x.say, '초대 코드가 틀리면 방을 못 만든다'); }
    y = await can('초대 코드로 선생님 방을 만든다', () => makeRoom(T1.au, T1.fs, { ...base, invite, pw: pw() })); if (y) codes.push(y);
    z = await can('다른 선생님도 자기 방을 만든다', () => makeRoom(T2.au, T2.fs, { ...base, invite, pw: pw() })); if (z) codes.push(z);
    if (!y || !z) throw { message: '방을 만들지 못해서 멈췄어요' };
    const { D, C } = S, set = (p, d) => F.setDoc(T1.D(`years/${y}/${p}`), d), up = d => F.updateDoc(T1.D(`years/${y}`), d);
    const put = (k, q, text) => F.setDoc(D(`years/${y}/answers/${k}_${q}`), { key: k, q, text, b: [text], hidden: false, at: F.serverTimestamp() });
    await set(`slots/${k2}`, { gen: 0, joined: true }); await set(`roster/${k2}`, who(2)); await set(`answers/${k2}_q1`, { key: k2, q: 'q1', text: T, hidden: false, at: F.serverTimestamp() }); await set('shared/all', { items: {} });
    await cannot('다른 방 선생님은 우리 반 명단을 못 본다', () => F.getDocs(T2.C(`years/${y}/roster`)));
    await cannot('다른 방 선생님은 우리 반 글을 못 본다', () => F.getDocs(T2.C(`years/${y}/answers`)));
    await cannot('다른 방 선생님은 우리 방 암호를 못 바꾼다', () => F.updateDoc(T2.D(`teachers/${y}`), { n: 'zzzzzz' }));
    await cannot('선생님은 초대 코드를 못 바꾼다', () => F.setDoc(T1.D('settings/invite'), { code: 'x' }));
    await can('학생이 비번을 정하고 들어온다', () => A.createUserWithEmailAndPassword(S.au, mailOf(k1, y, gen), passOf('1234')));
    await cannot('다른 번호로는 등록할 수 없다', () => F.setDoc(D(`years/${y}/slots/${keyOf(1, 1, 3)}`), { gen, joined: true }));
    await can('학년, 반, 번호, 이름이 선생님 명단에 등록된다', async () => { await F.setDoc(D(`years/${y}/slots/${k1}`), { gen, joined: true }); await F.setDoc(D(`years/${y}/roster/${k1}`), who(1)); await F.getDoc(T1.D(`years/${y}/roster/${k1}`)); });
    await cannot('다른 방에는 등록할 수 없다', () => F.setDoc(D(`years/${z}/slots/${k1}`), { gen, joined: true }));
    await cannot('다른 방은 열어 볼 수 없다', () => F.getDoc(D(`years/${z}`)));
    await cannot('등록한 이름을 학생이 바꾸지 못한다', () => F.updateDoc(D(`years/${y}/roster/${k1}`), { name: '다른이름' }));
    await cannot('다른 학생의 이름은 못 본다', () => F.getDoc(D(`years/${y}/roster/${k2}`)));
    await cannot('학생은 명단을 한꺼번에 못 본다', () => F.getDocs(C(`years/${y}/roster`)));
    await can('자기 글을 저장하고 다시 읽는다', async () => { await put(k1, 'q1', T); await F.getDocs(F.query(C(`years/${y}/answers`), F.where('key', '==', k1))); });
    await cannot('다른 학생의 글은 못 읽는다', () => F.getDoc(D(`years/${y}/answers/${k2}_q1`)));
    await cannot('전체 글을 한꺼번에 못 읽는다', () => F.getDocs(C(`years/${y}/answers`)));
    await cannot('다른 학생 이름으로 못 쓴다', () => put(k2, 'q2', T));
    await cannot('2줄이 안 되면 저장되지 않는다', () => put(k1, 'q2', '짧은 글'));
    await cannot('공개 전에는 전체 공개본을 못 본다', () => F.getDoc(D(`years/${y}/shared/all`)));
    await cannot('학생은 설정을 못 바꾼다', () => F.updateDoc(D(`years/${y}`), { closed: true }));
    await up({ lock: true }); await F.deleteDoc(T1.D(`years/${y}/slots/${k1}`)); await cannot('등록을 마감하면 새로 등록할 수 없다', () => F.setDoc(D(`years/${y}/slots/${k1}`), { gen, joined: true })); await set(`slots/${k1}`, { gen, joined: true });
    await up({ showAnswers: true }); await can('공개하면 전체 공개본이 보인다', () => F.getDoc(D(`years/${y}/shared/all`)));
    await up({ closed: true }); await cannot('닫은 뒤에는 못 쓴다', () => put(k1, 'q3', T));
    const an = D(`years/${y}/rooms/1111/ans/${k1}`), rank = d => set('rooms/1111', { id: '1', state: 'wait', i: -1, n: 2, sec: 20, q: null, ...d });
    await set(`spelling/${k2}`, { cards: 0 }); await set('games/1', { kind: 'rank' }); await rank({});
    await can('맞춤법 기록을 저장하고 읽는다', async () => { const r = D(`years/${y}/spelling/${k1}`); await F.setDoc(r, { lv: { 1: 9 }, w: {}, t: {}, boss: {}, n: 10, ok: 9, v10: 0, start: 0, cards: F.increment(1), at: F.serverTimestamp() }, { merge: true }); await F.getDoc(r); });
    await cannot('다른 학생의 맞춤법 기록은 못 읽는다', () => F.getDoc(D(`years/${y}/spelling/${k2}`)));
    await can('접속 번호로 랭킹전에 들어온다', async () => { await F.getDoc(D(`years/${y}/rooms/1111`)); await F.setDoc(an, { a: {} }); });
    await cannot('시작하기 전에는 답을 못 낸다', () => F.updateDoc(an, { 'a.q0': { c: '돼', ms: 1 } }));
    await rank({ state: 'q', i: 0 }); await can('지금 문제에 답한다', () => F.updateDoc(an, { 'a.q0': { c: '돼', ms: 1 } }));
    await cannot('낸 답은 못 바꾼다', () => F.updateDoc(an, { 'a.q0': { c: '되', ms: 1 } }));
    await F.updateDoc(T1.D(`years/${y}/slots/${k1}`), { gen: F.increment(1), joined: false });
    await cannot('비번을 초기화하면 예전 비번으로는 못 읽는다', () => F.getDoc(D(`years/${y}`)));
  } catch (x) { line(false, x.message && !x.code ? x.message : errMsg(x)); }
  finally {
    try {
      if (y) { const refs = [T1.D(`years/${y}/rooms/1111`)]; for (const c of ['roster', 'slots', 'answers', 'shared', 'spelling', 'games', 'rooms/1111/ans']) (await F.getDocs(T1.C(`years/${y}/${c}`))).forEach(d => refs.push(d.ref)); refs.push(T1.D(`years/${y}`)); const bt = F.writeBatch(T1.fs); refs.forEach(r => bt.delete(r)); await bt.commit(); }
      if (z) await F.deleteDoc(T2.D(`years/${z}`));
      for (const c of codes) { await F.deleteDoc(at.door(c)); await F.deleteDoc(F.doc(db, `claims/${c}`)); }
    } catch (x) { line(false, '시험 자료 지우기: ' + errMsg(x)); }
    for (const p of [T1, T2, S]) try { await p.au.currentUser?.delete(); } catch { /* 시험 계정이 남아도 쓸 수 있는 것은 없음 */ }
    const ok = R.length === TOTAL && R.every(Boolean);
    out.insertAdjacentHTML('beforeend', `<p class="warn"><b>${ok ? '모두 통과했어요. 써도 좋아요.' : '문제가 있어요. 학생에게 나눠 주지 말고, 이 화면을 찍어 알려 주세요.'}</b></p>`);
    if ($('#ck')) $('#ck').disabled = false;
  }
}
