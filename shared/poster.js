// 소개장 한 장: 학생이 쓰는 화면, 다 쓴 화면, 선생님 화면, 인쇄가 모두 이 모양을 함께 씀
import { esc, partsOf } from './app.js?v=16';

export const POWERS = ['유머력', '친절력', '설명력', '칭찬력', '공감력'];
export const isHero = q => q.id === 'q1';                                 // 1번 칸은 글 두 칸 뒤에 모습과 능력을 함께 저장
export const needOf = q => (partsOf(q).length - 1) / 2 + (isHero(q) ? 2 : 0);
export const lookOf = b => /^\d{3}$/.test(b?.at(-2) || '') ? b.at(-2) : '000';
export const powerOf = b => /^[0-5]{5}$/.test(b?.at(-1) || '') ? [...b.at(-1)].map(Number) : [0, 0, 0, 0, 0];

// 선생님 캐릭터 그림. 바꾸려면 img/teacher.webp만 바꾸면 됨
export const avatar = () => `<img class="ava" src="${new URL('../img/teacher.webp?v=16', import.meta.url)}" width="720" height="720" alt="선생님 캐릭터">`;
const ICONS = ['star', 'trophy', 'heart', 'alert', 'say', 'sprout', 'bulb', 'letter'].map(n => `<img class="ico" src="${new URL(`../img/${n}.webp?v=16`, import.meta.url)}" width="128" height="128" alt="">`);

// 저장된 글을 보기 좋게: '1. ' 줄은 번호 동그라미로
const view = t => String(t).split('\n').map(l => { const m = /^(\d)\. (.*)$/.exec(l); return m ? `<div class="ln"><b>${m[1]}</b><span>${esc(m[2])}</span></div>` : /^“.*”$/.test(l) ? `<div class="say">${esc(l.slice(1, -1))}</div>` : `<p>${esc(l)}</p>`; }).join('');
const bars = p => POWERS.map((n, i) => `<div class="pw"><span>${n}</span><i><u style="width:${p[i] / 5 * 100}%"></u></i><em>${Number.isInteger(p[i]) ? p[i] : p[i].toFixed(1)}</em></div>`).join('');

/* d: title, by, foot, questions, look, power
   body(q): 그 질문 칸에 넣을 html. 빈 글이면 칸을 만들지 않음. hero: 캐릭터 아래에 넣을 html */
export function poster(d) {
  const [q1, ...others] = d.questions, say = others.find(q => q.id === 'q5'), rest = others.filter(q => q !== say);          // 자주 하시는 말은 능력 아래 자리에
  const box = (q, c) => { const h = d.body(q); return h ? `<section class="pc tape ${c}" data-q="${q.id}"><h2>${ICONS[d.questions.indexOf(q) % 8]}${esc(d.edit ? q.q : q.t || q.q)}</h2>${h}</section>` : ''; };
  const hero = d.body(q1), power = d.powerHTML || (d.power?.some(x => x) ? bars(d.power) : ''), sayBox = say ? box(say, 'c7') : '';
  return `<article class="intro"><header class="ph"><h1>${esc(d.title)}</h1><p>${esc(d.by || '')}</p></header>
    ${hero || power || sayBox ? `<div class="hero" ${hero ? `data-q="${q1.id}"` : ''}><section class="pc me"><div class="face">${avatar()}</div>${hero}</section>${power || sayBox ? `<div class="right">${power ? `<section class="pc pow"><h2>${ICONS[0]}선생님의 능력</h2>${power}${d.state || ''}</section>` : ''}${sayBox}</div>` : ''}</div>` : ''}
    <div class="cols">${rest.map((q, i) => box(q, `c${i + 1}`)).join('')}</div>${d.foot ? `<footer>${esc(d.foot)}</footer>` : ''}</article>`;
}
const titleOf = t => t ? `${t} 선생님을 소개합니다` : '우리 선생님을 소개합니다';
// 학생 한 명의 소개장. get(질문)은 { text, b }를 돌려줌
export function studentPoster({ year, className, teacher, name, questions, get }) {
  const h = get(questions[0])?.b;
  return poster({ title: titleOf(teacher), by: `쓴 사람: ${name}`, foot: `${year}학년도 ${className || ''}`, questions, look: lookOf(h), power: powerOf(h),
    body: q => { const a = get(q); return !a ? '' : isHero(q) && a.b?.length === 4 ? `<h3>${esc(a.b[0])}</h3><p>${esc(a.b[1])}</p>` : view(a.text); } });
}
// 우리 반 사용 설명서 한 장: 반 전체의 글을 모은 것. top은 능력마다 5점을 준 사람 수, n은 함께한 사람 수
const counts = d => POWERS.map((p, i) => `<div class="pw cnt"><span>${p}</span><i><u style="width:${d.top[i] / Math.max(1, d.n) * 100}%"></u></i><em>${d.top[i]}명</em></div>`).join('') + '<p class="note">5점을 준 사람 수예요.</p>';
export function introHTML(d) {
  const nick = t => { const [a, ...r] = t.split('\n'); return `<h3>${esc(a)}</h3>${r.length ? `<p>${esc(r.join(' '))}</p>` : ''}`; };
  return poster({ title: d.teacher ? `${d.teacher} 선생님 사용 설명서` : '우리 선생님 사용 설명서', by: '선배들이 후배에게 물려줘요', foot: `${d.year}학년도 ${d.className || ''}${d.n ? ` ${d.n}명이 함께 만들었어요` : ' 드림'}`, questions: (d.questions || []).map(q => ({ ...q, t: (q.t || q.q).replace(/\s*TOP ?3$/, '') })), look: d.look, power: d.power, powerHTML: d.top && d.n ? counts(d) : '',
    body: q => { const L = d.blocks?.[q.id] || []; return isHero(q) ? L.map(nick).join('') : L.map(t => /^“.*”$/.test(t) ? `<div class="say">${esc(t.slice(1, -1))}</div>` : `<div class="one">${view(t)}</div>`).join(''); } });
}

// 예시: 지어낸 글
export const SAMPLE = { year: '2026', className: '6학년 7반', teacher: '', name: '홍길동', a: {
  q1: { b: ['웃음 마법사', '수업을 시작할 때마다 재미있는 이야기를 해 주셔서 월요일 아침에도 웃게 돼요. 틀려도 괜찮다고 늘 말해 주세요.', '010', '54544'] },
  q2: { text: '1. 비 오는 날 다 같이 뛰었던 체육\n2. 모둠별로 만든 연극 놀이\n3. 우리가 쓴 시로 만든 학급 시집' },
  q3: { text: '틀려도 손을 번쩍 들고 발표할 때요. 활짝 웃으시면서 "도전했네!" 하고 엄지를 들어 주세요.' },
  q4: { text: '친구가 말할 때 끼어들면 안 돼요. 소리치지 않고 조용히 기다리시는데, 그게 더 떨려요.' },
  q5: { text: '“실패해도 괜찮아!”\n발표하다가 틀렸을 때 꼭 해 주시는 말이에요. 이 말을 들으면 다시 해 볼 힘이 나요.' },
  q6: { text: '1. 발표할 때 목소리가 커졌어요\n2. 어려운 수학 문제도 끝까지 풀어요\n3. 친구에게 먼저 사과할 수 있어요' },
  q7: { text: '모르면 바로 손 들고 물어봐. 끝까지 알려 주셔! 준비물은 전날 저녁에 챙겨 두면 아침이 편해.' },
  q8: { text: '선생님, 1년 동안 제 이름을 다정하게 불러 주셔서 고맙습니다. 중학교에 가서도 도전하는 사람이 될게요!' } } };
