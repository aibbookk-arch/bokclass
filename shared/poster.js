// 소개장 한 장: 학생이 쓰는 화면, 다 쓴 화면, 선생님 화면, 인쇄가 모두 이 모양을 함께 씀
import { esc, partsOf } from './app.js?v=9';

export const POWERS = ['유머력', '친절력', '설명력', '칭찬력', '공감력'];
export const LOOKS = [['머리 모양', 5], ['안경', 2], ['옷 색', 5]];       // 모습은 세 자리 숫자로 저장. 예: 210
export const isHero = q => q.id === 'q1';                                 // 1번 칸은 글 두 칸 뒤에 모습과 능력을 함께 저장
export const needOf = q => (partsOf(q).length - 1) / 2 + (isHero(q) ? 2 : 0);
export const lookOf = b => /^\d{3}$/.test(b?.at(-2) || '') ? b.at(-2) : '000';
export const powerOf = b => /^[0-5]{5}$/.test(b?.at(-1) || '') ? [...b.at(-1)].map(Number) : [0, 0, 0, 0, 0];

const K = '#43375f', L = `stroke="${K}" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"`;
/* ---------- 캐릭터: 여자 선생님과 아이들. 얼굴은 한 가지 그림체를 함께 씀 ---------- */
const OL = '#5a3636', O = `stroke="${OL}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"`, SKIN = '#ffe6d5';
const HEAD = 'M65 100Q62 150 120 157Q178 150 175 100Q172 48 120 48Q68 48 65 100Z';
const eye = x => `<ellipse cx="${x}" cy="114" rx="9" ry="12" fill="#4b2b2e"/><ellipse cx="${x}" cy="120" rx="6" ry="5" fill="#a4615a"/><circle cx="${x + 3}" cy="108.500" r="3.800" fill="#fff"/><circle cx="${x - 3.500}" cy="119" r="1.800" fill="#fff"/>`;
const face = lash => `<circle cx="64" cy="112" r="8" fill="${SKIN}" ${O}/><circle cx="176" cy="112" r="8" fill="${SKIN}" ${O}/><path d="${HEAD}" fill="${SKIN}" ${O}/>
  <ellipse cx="80" cy="130" rx="10" ry="6.500" fill="#ff9fa8" opacity=".75"/><ellipse cx="160" cy="130" rx="10" ry="6.500" fill="#ff9fa8" opacity=".75"/>${eye(96)}${eye(144)}
  ${lash ? '<path d="M86 106q-4-1-6-5M85 111q-4 0-7-2M154 106q4-1 6-5M155 111q4 0 7-2" fill="none" stroke="#4b2b2e" stroke-width="2.600" stroke-linecap="round"/>' : ''}
  <path d="M88 93q7-5 14-2M138 91q7-3 14 2" fill="none" stroke="#8a5a4a" stroke-width="2.600" stroke-linecap="round"/><path d="M119 125q1.500 1.500 3 0" fill="none" stroke="#e59a86" stroke-width="2.400" stroke-linecap="round"/>
  <path d="M110 133q10 4 20 0-1 13-10 13t-10-13z" fill="#d9525e" ${O}/><path d="M113.500 141q6.500-4 13 0-2 5-6.500 5t-6.500-5z" fill="#ff9fa8"/>`;
const shine = c => `<path d="M82 66q10-11 26-13" fill="none" stroke="${c}" stroke-width="6" stroke-linecap="round" opacity=".75"/><circle cx="118" cy="52.500" r="3" fill="${c}" opacity=".75"/>`;
const ribbon = (x, y, c) => `<g fill="${c}" ${O}><path d="M${x} ${y}q-17-13-18 0t18 0zM${x} ${y}q17-13 18 0t-18 0z"/><circle cx="${x}" cy="${y}" r="4.500"/></g>`;

export function avatar(look = '000') {
  const [h, g, c] = [...look].map(Number), H = '#7d4c3c', cloth = ['#ff9db0', '#8cc3f2', '#8fd3ae', '#ffc861', '#b9a3ea'][c % 5], dark = ['#ef7f96', '#69a9e2', '#6cbd90', '#f0ad38', '#9d84d9'][c % 5];
  const cap = `<path d="M59 102Q54 32 120 30Q186 32 181 102Q180 122 172 134H68Q60 122 59 102Z" fill="${H}" ${O}/>`;
  const back = [
    `<path d="M58 98Q52 32 120 30Q188 32 182 98Q182 124 193 146Q206 172 190 190Q196 208 172 210Q160 210 154 198H86Q80 210 68 210Q44 208 50 190Q34 172 47 146Q58 124 58 98Z" fill="${H}" ${O}/><path d="M60 150q-8 18 4 32M180 150q8 18-4 32" fill="none" stroke="#a87058" stroke-width="4" stroke-linecap="round"/>`,
    `<path d="M57 98Q52 32 120 30Q188 32 183 98Q188 134 184 158Q178 172 154 166H86Q62 172 56 158Q52 134 57 98Z" fill="${H}" ${O}/>`,
    `<path d="M66 66Q24 52 22 104Q20 146 36 176Q40 160 50 158Q66 128 70 92Z" fill="${H}" ${O}/><path d="M36 92q-5 26 2 48" fill="none" stroke="#a87058" stroke-width="4" stroke-linecap="round"/>${cap}${ribbon(62, 66, dark)}`,
    `<circle cx="120" cy="24" r="21" fill="${H}" ${O}/><path d="M108 16q8-8 18-5" fill="none" stroke="#a87058" stroke-width="4" stroke-linecap="round"/>${cap}<path d="M101 37q19 9 38 0" fill="none" stroke="${dark}" stroke-width="8" stroke-linecap="round"/>`,
    `<path d="M57 98Q52 32 120 30Q188 32 183 98L192 212Q120 222 48 212Z" fill="${H}" ${O}/><path d="M62 150l-4 46M178 150l4 46" fill="none" stroke="#a87058" stroke-width="4" stroke-linecap="round"/>`
  ][h % 5];
  const bangs = `<path d="M61 112Q58 46 120 42Q182 46 179 112Q171 100 167 82Q152 84 142 66Q134 84 112 85Q104 85 98 80Q92 92 78 94Q68 98 61 112Z" fill="${H}"/><path d="M61 112Q68 98 78 94Q92 92 98 80Q104 85 112 85Q134 84 142 66Q152 84 167 82Q171 100 179 112" fill="none" ${O}/>${shine('#c08a70')}`;
  return `<svg viewBox="0 0 240 306" class="ava" role="img" aria-label="선생님 캐릭터">${back}
  <path d="M105 268v24M135 268v24" stroke="${OL}" stroke-width="17" stroke-linecap="round"/><path d="M105 268v22M135 268v22" stroke="${SKIN}" stroke-width="11" stroke-linecap="round"/><path d="M93 298q0-10 12-10t12 10zM123 298q0-10 12-10t12 10z" fill="${dark}" ${O}/>
  <path d="M84 226L70 270Q120 284 170 270L156 226Z" fill="#fff3dc" ${O}/><path d="M102 238l-6 34M120 238v37M138 238l6 34" fill="none" stroke="#e8cfa6" stroke-width="3" stroke-linecap="round"/>
  <rect x="110" y="148" width="20" height="22" fill="#fbd3bd"/><path d="M80 234Q74 172 106 164L120 176L134 164Q166 172 160 234Q120 244 80 234Z" fill="${cloth}" ${O}/><path d="M104 165L120 204L136 165L128 162L120 170L112 162Z" fill="#fff" ${O}/><path d="M120 204v35" stroke="${OL}" stroke-width="2.500"/><circle cx="127" cy="214" r="2.600" fill="#fff"/><circle cx="127" cy="227" r="2.600" fill="#fff"/>
  <path d="M157 188Q186 186 196 158" fill="none" stroke="${OL}" stroke-width="25" stroke-linecap="round"/><path d="M157 188Q186 186 196 158" fill="none" stroke="${cloth}" stroke-width="19" stroke-linecap="round"/><circle cx="152" cy="190" r="11" fill="${cloth}"/>
  <path d="M190 154q-6-22 2-22 3-9 9-5 6-4 8 3 7 0 5 9-1 12-9 17-9 4-15-2z" fill="${SKIN}" ${O}/>
  ${face(true)}${bangs}
  ${g ? `<g fill="#ffffff22" stroke="#6b4a8a" stroke-width="3.600"><circle cx="96" cy="114" r="17"/><circle cx="144" cy="114" r="17"/><path d="M113 111q7-4 14 0" fill="none"/></g>` : ''}
  <g transform="rotate(-8 88 214)"><rect x="66" y="192" width="44" height="40" rx="4" fill="#6fa8dc" ${O}/><path d="M73 193v38" stroke="${OL}" stroke-width="2.500"/><path d="M92 219s-10-6-10-12a5 5 0 0 1 10-2 5 5 0 0 1 10 2c0 6-10 12-10 12z" fill="#fff"/></g>
  <path d="M82 184Q62 204 78 226" fill="none" stroke="${OL}" stroke-width="22" stroke-linecap="round"/><path d="M82 184Q62 204 78 226" fill="none" stroke="${cloth}" stroke-width="16" stroke-linecap="round"/><circle cx="85" cy="229" r="9" fill="${SKIN}" ${O}/>
  ${ribbon(120, 170, dark)}</svg>`;
}
// 머리글 양쪽에서 손을 흔드는 아이들
const kid = (back, front, cloth) => `<svg viewBox="20 14 200 200" class="kid" aria-hidden="true">${back}<path d="M70 216Q68 164 104 158H136Q172 164 170 216Z" fill="${cloth}" ${O}/><path d="M160 186Q190 182 198 152" fill="none" stroke="${OL}" stroke-width="26" stroke-linecap="round"/><path d="M160 186Q190 182 198 152" fill="none" stroke="${cloth}" stroke-width="20" stroke-linecap="round"/><circle cx="152" cy="190" r="11" fill="${cloth}"/><circle cx="201" cy="142" r="12" fill="${SKIN}" ${O}/>${face(false)}${front}</svg>`;
const KIDS = kid(`<g fill="#b5703f" ${O}><path d="M64 70Q22 56 26 108Q28 132 42 146Q60 124 72 92Z"/><path d="M176 70Q218 56 214 108Q212 122 204 130Q184 118 168 92Z"/></g><path d="M60 104Q54 34 120 32Q186 34 180 104Z" fill="#b5703f" ${O}/>${ribbon(60, 66, '#ff8fa3')}${ribbon(180, 66, '#ff8fa3')}`, `<path d="M62 108Q58 46 120 42Q182 46 178 108Q172 94 164 84Q142 90 120 84Q98 90 76 84Q68 94 62 108Z" fill="#b5703f"/><path d="M62 108Q68 94 76 84Q98 90 120 84Q142 90 164 84Q172 94 178 108" fill="none" ${O}/>${shine('#e0a06c')}`, '#8cc3f2')
  + kid('', `<path d="M58 108Q48 34 118 32Q132 20 138 34Q190 42 182 108Q174 96 170 80Q158 88 150 74Q138 90 124 76Q110 92 98 78Q88 92 74 84Q66 96 58 108Z" fill="#4c4468" ${O}/>${shine('#8a80ac')}`, '#8fd3ae');
const DECO = `<svg viewBox="0 0 300 190" class="deco" aria-hidden="true" fill="#fff"><path d="M38 50l5 13 13 5-13 5-5 13-5-13-13-5 13-5zM262 120l4 10 10 4-10 4-4 10-4-10-10-4 10-4z"/><path d="M262 58s-15-9-15-18a7.500 7.500 0 0 1 15-3 7.500 7.500 0 0 1 15 3c0 9-15 18-15 18zM42 142s-11-7-11-14a6 6 0 0 1 11-2 6 6 0 0 1 11 2c0 7-11 14-11 14z"/></svg>`;
const I = (d) => `<svg viewBox="0 0 32 32" class="ico" aria-hidden="true"><g stroke="${K}" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round">${d}</g></svg>`;
const star = '<path d="M16 3l4 8.500 9 1.200-6.600 6.300 1.700 9.200L16 23.700 7.900 28.200l1.700-9.200L3 12.700l9-1.200z" fill="#ffc93c"/>';
const ICONS = [I(star),
  I('<path d="M9 5h14v8a7 7 0 0 1-14 0z" fill="#ffc93c"/><path d="M9 8H4q0 7 6 7M23 8h5q0 7-6 7M16 20v5M10 28h12" fill="none"/>'),
  I('<path d="M16 28S3 20 3 11.500A6.500 6.500 0 0 1 16 9a6.500 6.500 0 0 1 13 2.500C29 20 16 28 16 28z" fill="#ff7f90"/>'),
  I('<path d="M16 4l13 23H3z" fill="#ffb03a"/><path d="M16 12v7M16 23v.2" fill="none"/>'),
  I('<path d="M4 6h24v16H15l-7 6v-6H4z" fill="#fff"/><path d="M10 12h12M10 16h8" fill="none"/>'),
  I('<path d="M16 28V14" fill="none"/><path d="M16 17Q5 17 5 7q11 0 11 10zM16 14q0-9 11-9 0 10-11 9z" fill="#6cc98f"/>'),
  I('<path d="M11 21q-5-4-5-9a10 10 0 0 1 20 0q0 5-5 9z" fill="#ffd84d"/><path d="M12 25h8M13 28.500h6" fill="none"/>'),
  I('<rect x="3" y="7" width="26" height="19" rx="2" fill="#ffc7d6"/><path d="M4 8l12 10L28 8" fill="none"/>')];

// 저장된 글을 보기 좋게: '1. ' 줄은 번호 동그라미로
const view = t => String(t).split('\n').map(l => { const m = /^(\d)\. (.*)$/.exec(l); return m ? `<div class="ln"><b>${m[1]}</b><span>${esc(m[2])}</span></div>` : /^“.*”$/.test(l) ? `<div class="say">${esc(l.slice(1, -1))}</div>` : `<p>${esc(l)}</p>`; }).join('');
const bars = p => POWERS.map((n, i) => `<div class="pw"><span>${n}</span><i><u style="width:${p[i] / 5 * 100}%"></u></i><em>${Number.isInteger(p[i]) ? p[i] : p[i].toFixed(1)}</em></div>`).join('');

/* d: title, by, foot, questions, look, power
   body(q): 그 질문 칸에 넣을 html. 빈 글이면 칸을 만들지 않음. hero: 캐릭터 아래에 넣을 html */
export function poster(d) {
  const [q1, ...others] = d.questions, say = others.find(q => q.id === 'q5'), rest = others.filter(q => q !== say);          // 자주 하시는 말은 능력 아래 자리에
  const box = (q, c) => { const h = d.body(q); return h ? `<section class="pc tape ${c}" data-q="${q.id}"><h2>${ICONS[d.questions.indexOf(q) % 8]}${esc(d.edit ? q.q : q.t || q.q)}</h2>${h}</section>` : ''; };
  const hero = d.body(q1), power = d.powerHTML || (d.power?.some(x => x) ? bars(d.power) : ''), sayBox = say ? box(say, 'c7') : '';
  return `<article class="intro"><header class="ph">${KIDS}<h1>${esc(d.title)}</h1><p>${esc(d.by || '')}</p></header>
    ${hero || power || sayBox ? `<div class="hero" ${hero ? `data-q="${q1.id}"` : ''}><section class="pc me"><div class="face">${DECO}<div class="avabox">${avatar(d.look)}</div></div>${d.lookHTML || ''}${hero}</section>${power || sayBox ? `<div class="right">${power ? `<section class="pc pow"><h2>${ICONS[0]}선생님의 능력</h2>${power}${d.state || ''}</section>` : ''}${sayBox}</div>` : ''}</div>` : ''}
    <div class="cols">${rest.map((q, i) => box(q, `c${i + 1}`)).join('')}</div>${d.foot ? `<footer>${esc(d.foot)}</footer>` : ''}</article>`;
}
const titleOf = t => t ? `${t} 선생님을 소개합니다` : '우리 선생님을 소개합니다';
// 학생 한 명의 소개장. get(질문)은 { text, b }를 돌려줌
export function studentPoster({ year, className, teacher, name, questions, get }) {
  const h = get(questions[0])?.b;
  return poster({ title: titleOf(teacher), by: `쓴 사람: ${name}`, foot: `${year}학년도 ${className || ''}`, questions, look: lookOf(h), power: powerOf(h),
    body: q => { const a = get(q); return !a ? '' : isHero(q) && a.b?.length === 4 ? `<h3>${esc(a.b[0])}</h3><p>${esc(a.b[1])}</p>` : view(a.text); } });
}
// 반 전체 소개장: 선생님이 고른 글을 모은 것
export function introHTML(d) {
  return poster({ title: titleOf(d.teacher), by: '선배들이 후배에게 전해요', foot: `${d.year}학년도 ${d.className || ''} 드림`, questions: d.questions || [], look: d.look, power: d.power,
    body: q => (d.blocks?.[q.id] || []).map(t => `<div class="one">${view(t)}</div>`).join('') });
}

// 예시: 지어낸 글
export const SAMPLE = { year: '2026', className: '6학년 7반', teacher: '', name: '홍길동(예시)', a: {
  q1: { b: ['웃음 마법사', '수업을 시작할 때마다 재미있는 이야기를 해 주셔서 월요일 아침에도 웃게 돼요. 틀려도 괜찮다고 늘 말해 주세요.', '010', '54544'] },
  q2: { text: '1. 비 오는 날 다 같이 뛰었던 체육\n2. 모둠별로 만든 연극 놀이\n3. 우리가 쓴 시로 만든 학급 시집' },
  q3: { text: '틀려도 손을 번쩍 들고 발표할 때요. 활짝 웃으시면서 "도전했네!" 하고 엄지를 들어 주세요.' },
  q4: { text: '친구가 말할 때 끼어들면 안 돼요. 소리치지 않고 조용히 기다리시는데, 그게 더 떨려요.' },
  q5: { text: '“실패해도 괜찮아!”\n발표하다가 틀렸을 때 꼭 해 주시는 말이에요. 이 말을 들으면 다시 해 볼 힘이 나요.' },
  q6: { text: '1. 발표할 때 목소리가 커졌어요\n2. 어려운 수학 문제도 끝까지 풀어요\n3. 친구에게 먼저 사과할 수 있어요' },
  q7: { text: '모르면 바로 손 들고 물어봐. 끝까지 알려 주셔! 준비물은 전날 저녁에 챙겨 두면 아침이 편해.' },
  q8: { text: '선생님, 1년 동안 제 이름을 다정하게 불러 주셔서 고맙습니다. 중학교에 가서도 도전하는 사람이 될게요!' } } };
