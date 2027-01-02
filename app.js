/* AI 말대로 가면 지각 — 메인 앱 스크립트
 * 1) 빈 결과 · 3초 느린 응답 · 12초 타임아웃 · 오프라인 · 재시도(#retry) 상태 처리
 * 2) 약속 시간 다이얼 · 실제 도로망 도보 계산 · 추천 종이 벽 · 일어날 시각 알람
 * 3) AI 말대로 가 보기: 추천만 믿고 실제 길로 나서서, 돌아설 때와 일어날 때를 직접 고르는 장면
 * 4) AI 답 붙여넣기 지각 도장 검증 · 지각 성적표 PNG 저장 · 최근 검증 기기 내 복원
 */
{
const CFG = window.JIGAK_CFG;
const D0 = { ...CFG.D0, c: [0, 0], v: 1300 }, D = [D0], WEEK = CFG.WEEK, STS = CFG.STS, ROAD = CFG.ROAD;
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const STAY = [15, 30], MIN = 10, MAX = 90, R = 148, FAR = 4000;
const SLOW_MS = 3000, FETCH_TIMEOUT_MS = 12000;

/* ============================================================================
 * 1. 오류 · 빈 결과 · 느린 응답 · 오프라인 · 다시 시도(#retry) 상태 처리
 * ============================================================================ */
let again = null;
const showStatus = (msg, retryFn) => {
  again = retryFn || null;
  $('where').innerHTML = msg
    ? esc(msg) + (retryFn ? '<button type="button" id="retry">다시 시도</button>' : '')
    : '';
};
const say = (...a) => { place(); showStatus(...a); reveal(a[0]); };
$('where').addEventListener('click', e => { if (e.target.closest('#retry')) again?.(); });

const startSlowTimer = (isStillActive, onSlow) => setTimeout(() => {
  if (isStillActive()) onSlow();
}, SLOW_MS);

async function fetchJsonWithTimeout(url) {
  if (navigator.onLine === false) throw Object.assign(new Error('OFFLINE'), { code: 'OFFLINE' });
  const signal = AbortSignal.timeout ? AbortSignal.timeout(FETCH_TIMEOUT_MS) : undefined;
  const res = await fetch(url, { signal });
  if (!res.ok) throw Object.assign(new Error('HTTP_' + res.status), { code: 'HTTP' });
  return res.json();
}

// 안내는 방금 만진 칸 바로 아래에, 화면 안에 띄운다
let spot0 = 'when';
const place = () => { const f = $(spot0); if (f.nextElementSibling != $('where')) f.after($('where')); };
const reveal = msg => { if (msg && spot0 == 'me') $('where').scrollIntoView({ block: 'nearest' }); };

const renderEmptyRecommendation = (kind, otherCount, minBefore) =>
  `<li style="grid-column:1/-1;padding:18px 8px;font-weight:700">다녀올 수 있는 ${kind ? '밥집이' : '카페가'} 없어요.${otherCount || minBefore < 999 ? ' ' : ''}${otherCount ? `${kind ? '카페는' : '밥집은'} ${otherCount}곳 있고${minBefore < 999 ? ', ' : '.'}` : ''}${minBefore < 999 ? `${kind ? '밥집은' : '카페는'} 약속 ${minBefore}분 전부터 있어요.` : ''}</li>`;

const renderPasteFailure = () =>
  '<p>가게 이름을 못 받았어요. 인터넷을 확인하고 다시 해 주세요.</p><div class="act2"><button class="pri" data-a="retry">다시 시도</button></div>';

addEventListener('offline', () => showStatus('인터넷 연결이 끊겼어요. 이미 열린 곳은 그대로 돌려 볼 수 있어요.'));
addEventListener('online', () => showStatus(''));

/* ============================================================================
 * 2. 상태 · URL 해시 · 즐겨찾기 & 최근 검증 기록(localStorage, 기기 내 전용)
 * ============================================================================ */
let me = null, passed = null, spots = null, s = 0, T = 45, A = 0, hashAt = 0, tab = 0;
let P = null, M = null, want = null, custom = false, follow = false, turn = 0;
let sel = null, shown = -1, prev = null, ac = null, lastHit = 0, lastSel = '#rec';
// 장면. trip은 AI의 추천, run은 도는 중인 번호, clock은 나선 뒤 흐른 분, act는 발길을 돌린 때, done은 끝난 결과, view는 길에 맞춰 당긴 지도, dare는 친구가 보낸 도전
let trip = null, run = 0, clock = null, act = null, done = null, view = null, dare = null, base0 = null, near = null;
// base0은 나선 순간의 남은 분과 시각. 장면은 이때를 기준으로 그려서, 결과를 띄워 둔 동안에도 바깥의 남은 분은 그대로 흐른다
const halt = () => { run = 0; clock = act = done = view = base0 = null; };
const sT = () => base0 ? base0.T : T, sh = m => hm(m + (base0 ? base0.n - now() : 0));
let leaving = false, only = null, off = new Set(), torn = null, Z = null, fresh = false;

const saved = k => { try { return localStorage.getItem(k); } catch { return null; } };
// 걷는 빠르기(1분에 m). 늦었다고 답하면 내 걸음에 맞춰 느려진다
let WALK = Math.min(67, Math.max(51, +saved('jigak_pace') || 67));
const key = p => { let h = 0; for (const c of p[8]) h = Math.imul(h, 31) + c.codePointAt(0) | 0; return (h >>> 0).toString(36).slice(-4); };
const now = () => Math.floor(Date.now() / 6e4);
const plan = m => { T = m; A = now() + m; halt(); };
const hm = m => new Date((now() + m) * 6e4).toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit', hour12: false });
const until = (h, m) => { const d = new Date(); d.setHours(h, m, 0, 0); const x = Math.round(d / 6e4) - now(); return x < -720 ? x + 1440 : x; };
const HERE = [D0.lat, D0.lng, D0.st];
const code = p => `@${p[0]},${p[1]},${encodeURIComponent(p[2]).replace(/~/g, '')}`;
const fromUrl = () => {
  const [h, k] = location.hash.slice(1).split('~'), [u, w] = h.split('@');
  const t = /^([01]\d|2[0-3])([0-5]\d)$/.exec(u);
  const x = t ? until(+t[1], +t[2]) : Math.max(MIN, Math.min(MAX, parseInt(u) || 45));
  only = null; want = k && k[0] != '!' ? k.split('.') : null; P = HERE; custom = false;
  const g = k?.[0] == '!' ? k.slice(1).split('.') : null;
  dare = g && u == x && x >= MIN && x <= MAX && /^[0-9a-z]{1,4}$/.test(g[0]) ? { k: g[0], T: x, ...(/^\d{1,2}$/.test(g[1]) && /^-?\d{1,2}$/.test(g[2]) && +g[2] >= -x ? { eat: +g[1], l: +g[2] } : {}) } : null;
  if (dare) trip = null;
  if (w) {
    const [a, b, ...n] = w.split(',');
    try {
      const q = [+a, +b, decodeURIComponent(n.join(',')).replace(/[<>"\\\x00-\x1f]/g, '').trim().slice(0, 40)];
      if (Math.abs(q[0]) < 90 && Math.abs(q[1]) < 180 && a && b && q[2]) P = q, custom = true;
    } catch {}
  }
  passed = x <= 0 ? t[1] + ':' + t[2] : null;
  plan(x > 0 ? x : 45);
};
const base = () => '#' + hm(T).replace(':', '') + (custom ? code(P) : '');
const page = () => location.origin + (custom ? '/' : `/${D0.at}/`) + base();
const hash = () => base() + (only?.length ? '~' + only.map(key).join('.') : '');
const offKey = () => 'off' + (custom ? P[2] : D0.at);
const loadOff = () => { off = new Set(); try { off = new Set(JSON.parse(sessionStorage.getItem(offKey()))); } catch {} };
const save = () => { clearTimeout(hashAt); try { history.replaceState(history.state, '', hash()); localStorage.setItem('jigak_place', JSON.stringify(P)); } catch {} };
const keep = () => { clearTimeout(hashAt); hashAt = setTimeout(() => leaving ? keep() : save(), 300); };

// 별표로 저장한 약속 장소, 지난번 약속 장소, 최근 붙여넣어 검증한 AI 답 (이 기기에만 저장)
const favs = () => { try { const f = JSON.parse(saved('jigak_fav')); return Array.isArray(f) ? f.filter(p => Array.isArray(p) && p[2] && isFinite(p[0]) && isFinite(p[1])) : []; } catch { return []; } };
const same = p => p[2] == P[2] && Math.abs(p[0] - P[0]) < .002;
const getRecentPaste = () => {
  try {
    const r = JSON.parse(saved('jigak_recent_paste'));
    return r?.text && Array.isArray(r?.place) && r.place[2] && isFinite(r.place[0]) && isFinite(r.place[1]) ? r : null;
  } catch { return null; }
};
const setRecentPaste = (place, text, summary) => { try { localStorage.setItem('jigak_recent_paste', JSON.stringify({ place: place.slice(0, 3), text: text.slice(0, 4000), summary })); } catch {} };

const chips = () => {
  const f = favs(), on = f.some(same);
  $('fav').setAttribute('aria-pressed', on);
  $('fav').querySelector('i').textContent = on ? '저장됨' : '저장';
  $('fav').setAttribute('aria-label', on ? `${P[2]} 저장 지우기` : `${P[2]} 저장하기`);
  const L = f.filter(p => !same(p)).map(p => `<a href="${esc(base() + code(p))}">★ ${esc(short(p[2]))}</a>`);
  if (lastAt && !same(lastAt) && !f.some(p => p[2] == lastAt[2])) {
    L.push(`<a href="${esc(base() + code(lastAt))}">지난번 약속 장소 ${esc(short(lastAt[2]))} 이어서 보기 →</a>`);
  }
  const rp = getRecentPaste();
  if (rp && !Z) {
    L.push(`<button type="button" data-rp="1">최근 검증 ${esc(short(rp.place[2]))} AI 답 다시 보기 →</button>`);
  }
  const v = visited();
  if (v) L.unshift(`<span>${esc(v.st)} 약속에 ${esc(short(v.n))} 들렀다 제시간에 왔어요?</span><button type="button" data-v="ok">네</button><button type="button" data-v="late">늦었어요</button>`);
  $('resume').innerHTML = L.join('');
  $('resume').hidden = !L.length;
};
// 알람을 켜거나 길을 찾은 가게. 약속이 지난 뒤 다시 열면 늦었는지 한 번 묻는다 (이 기기에만 저장)
const visited = () => { try { const v = JSON.parse(saved('jigak_visit')); return v?.n && v.at <= now() && now() - v.at < 10080 ? v : null; } catch { return null; } };
// 약속을 미루면 묻는 때도 미룬다
const later = () => { try { const v = JSON.parse(saved('jigak_visit')); if (v && v.at > now() && v.st == D[s].st && A > v.at) localStorage.setItem('jigak_visit', JSON.stringify({ ...v, at: A })); } catch {} };
const visit = p => { if (late(p) <= 0) try { localStorage.setItem('jigak_visit', JSON.stringify({ n: p[0], st: D[s].st, at: A })); } catch {} };
let lastAt = null;
try { const p = JSON.parse(saved('jigak_place')); if (location.pathname == '/' && !location.hash && p?.[2]) lastAt = p; } catch {}

$('resume').addEventListener('click', e => {
  const a = e.target.closest('button[data-v]')?.dataset.v; if (!a) return;
  if (a == 'late') WALK = Math.max(51, WALK - 4);
  try { localStorage.removeItem('jigak_visit'); localStorage.setItem('jigak_pace', WALK); } catch {}
  chips(); draw();
  say(a == 'late' ? `다음부터 1분에 ${WALK}m로 더 느리게 셀게요.` : '좋아요. 지금 걸음 그대로 셀게요.');
});
$('resume').addEventListener('click', async e => {
  const b = e.target.closest('button[data-rp]');
  if (!b) return;
  const rp = getRecentPaste();
  if (!rp) return;
  wake();
  if (!same(rp.place)) {
    P = rp.place.slice(0, 3); custom = true; follow = false; want = null; only = null;
    await load();
  }
  if ($('paste').hidden) $('ask').click();
  $('said').value = rp.text;
  stampAll();
});

$('fav').addEventListener('click', () => {
  const f = favs(), on = f.some(same), n = on ? f.filter(p => !same(p)) : [P.slice(0, 3), ...f].slice(0, 4);
  try { localStorage.setItem('jigak_fav', JSON.stringify(n)); } catch { return say('이 브라우저에서는 저장할 수 없어요.'); }
  chips();
  say(on ? `${P[2]} 저장을 지웠어요.` : `${ro2(P[2])} 저장했어요. 다음에 열면 맨 위에 떠요.`);
});
fromUrl();
addEventListener('hashchange', () => { lastAt = null; fromUrl(); load(); });

/* ============================================================================
 * 3. 도보 계산 · 원형 지도 다이얼 · 추천 메뉴 종이 벽
 * ============================================================================ */
const ro2 = t => { const c = t.charCodeAt(t.length - 1) - 44032; return t + (c >= 0 && c < 11172 && c % 28 ? '을' : '를'); };
const ro = t => { const c = t.charCodeAt(t.length - 1) - 44032, j = c % 28; return t + (c >= 0 && c < 11172 && j && j != 8 ? '으로' : '로'); };
const short = t => t.length > 11 ? t.slice(0, 10) + '…' : t;
const walk = p => p[5] / WALK, go = p => me ? p[11] / WALK : walk(p);
const late = (p, t = T) => Math.ceil(go(p) + walk(p) + STAY[p[1]] - t);
const reach = k => Math.max(0, (T - STAY[k]) / 2) * WALK / ROAD / D[s].v * R;
const area = (k, a) => {
  const r = reach(k);
  if (!me) return `<circle r="${Math.min(R, r)}" ${a}/>`;
  const x = me[0] / D[s].v * R / 2, y = -me[1] / D[s].v * R / 2, c = Math.hypot(x, y);
  return r > c ? `<g clip-path="url(#cut)"><ellipse rx="${r}" ry="${Math.sqrt(r * r - c * c)}" transform="rotate(${Math.atan2(y, x) * 180 / Math.PI})" ${a}/></g>` : '';
};

// AI 말대로 가 보기
const TOLD = /(?:도보|걸어서?|걸으면|거리)[^.\n·)]{0,14}?\d+\s*(?:[~∼–-]\s*\d+\s*)?(?:분|m\b|미터|km)|\d+\s*(?:[~∼–-]\s*\d+\s*)?(?:분|m|미터|km)\s*(?:정도|쯤|이내|안팎)?\s*(?:거리|떨어|걸어|도보|걸으)|(?:역|출구)\s*(?:에서)?\s*(?:약\s*)?\d+\s*(?:[~∼–-]\s*\d+\s*)?분/;
const lineOf = p => {
  const m = p[7] && p[7][1].startsWith(p[0]) && /^(?:\s*\([^)]*\))?\s*[:：—–-]\s*(.{8,})/.exec(p[7][1].slice(p[0].length));
  return m ? /^.*?[다요][.。](?=\s|$)|^.*/.exec(m[1].replace(/\s*\((?:[\w-]+\.)+\w+\)\.?$|\[\d+\]/g, ''))[0] : '';
};
const trek = p => go(p) + STAY[p[1]] + walk(p);
// 지도에 길이 다 들어오고 90분 안에 다녀오는 곳만 가 본다
const canGo = p => p[6] && T > 0 && T <= MAX && trek(p) <= 88 && Math.hypot(p[2] - D[s].c[0], p[3] - D[s].c[1]) <= D[s].v * .95;
const tripPool = () => {
  if (only || tab) return [];
  const L = Z ? Z.filter(z => z.p).map(z => ({ p: z.p, name: z.name, who: '붙여 넣은 답', line: z.line })) : D[s].p.filter(p => p[4] && p[7]).map(p => ({ p, name: p[0], who: p[7][0] + '의 추천', line: lineOf(p) || p[7][1] }));
  const rank = x => { const l = late(x.p); return (l >= 5 && l <= 40 ? 0 : l > 0 ? 100 : 200) + (x.p[1] ? 0 : 50) + (Z || lineOf(x.p) ? 0 : 25) + Math.abs(l - 17); };
  return L.filter(x => (x.p[7] || Z) && canGo(x.p)).sort((a, b) => rank(a) - rank(b));
};
// 친구의 말. [약속 시각에서 몇 분 뒤, 말]
const TALK = [[-15, '나 지금 나간다'], [-5, '나 곧 도착!'], [0, '나 도착!'], [3, '어디야?'], [7, '거의 다 왔어?'], [12, '배고파, 먼저 들어간다'], [20, '나 다 먹어 가…'], [30, '나 집에 간다']];
// 약속 장소까지 돌아가는 데 걸리는 분. 가는 길에 돌아서면 온 길을 되짚고, 내 위치에서 나섰으면 그 자리에서 약속 장소까지 직선거리로 어림한다
const spot = (p, t) => along(outway(p), t / go(p));
const outway = p => me && p.mine?.() ? line(p.mine(), 1) : line(p[6], 1);
const backMin = (p, t) => {
  const G = go(p); if (t >= G) return walk(p); if (!me) return t;
  const [x, y] = spot(p, t), [u, v] = at(0, 0);
  return Math.min(Math.hypot(x - u, y - v) / R * cam().v * ROAD / WALK, G - t + walk(p));
};
// 늦지 않게 돌아설 수 있는 마지막 때
const lastTurn = p => {
  const G = go(p), T = sT(), e = T - walk(p); if (e >= G) return Math.min(e, G + STAY[p[1]]);
  if (backMin(p, 0) > T) return null;
  let a = 0, b = G; for (let i = 0; i < 30; i++) { const m = (a + b) / 2; m + backMin(p, m) <= T ? a = m : b = m; }
  return a;
};
// 길의 앞부분 f(0~1)만
const part = (L, f) => {
  const e = along(L, f), d = L.slice(1).map((b, i) => Math.hypot(b[0] - L[i][0], b[1] - L[i][1]));
  let r = d.reduce((a, b) => a + b, 0) * Math.max(0, Math.min(1, f)), i = 0;
  while (i < d.length && r > d[i]) r -= d[i++];
  return [...L.slice(0, i + 1), e];
};
const line = (q, back) => { const L = []; for (let i = 0; i < q.length; i += 2) L.push(at(q[i], q[i + 1])); return back ? L.reverse() : L; };
// 길 위에서 f(0~1)만큼 간 자리
const along = (L, f) => {
  const d = L.slice(1).map((b, i) => Math.hypot(b[0] - L[i][0], b[1] - L[i][1]));
  let r = d.reduce((a, b) => a + b, 0) * Math.max(0, Math.min(1, f));
  for (let i = 0; i < d.length; i++) { if (r <= d[i]) { const k = d[i] ? r / d[i] : 0; return [L[i][0] + (L[i + 1][0] - L[i][0]) * k, L[i][1] + (L[i + 1][1] - L[i][1]) * k]; } r -= d[i]; }
  return L.at(-1);
};
const choose1 = step => {
  const L = tripPool(), i = L.findIndex(x => x.p == trip?.p);
  for (let k = 0; k < L.length; k++) { const x = L[(Math.max(0, i) + step + k) % L.length]; if (x.p[6]) return x; }
  return null;
};
const arc = (a, b, c) => { b = Math.min(b, 89.9); if (b <= a) return ''; const [x, y] = pt(a, 172.5), [u, v] = pt(b, 172.5); return `<path d="M${x} ${y}A172.5 172.5 0 ${b - a > MAX / 2 ? 1 : 0} 1 ${u} ${v}" fill="none" stroke="${c}" stroke-width="6"/>`; };
const tagAt = (x, y, t, bg, fg) => { const w = t.length * 11.5 + 12, e = Math.sqrt(Math.max(0, R * R - y * y)) - w / 2 - 2; x = e > 0 ? Math.max(-e, Math.min(e, x)) : 0; return `<g transform="translate(${x} ${y})"><rect x="${-w / 2}" y="-10" width="${w}" height="20" rx="2" fill="${bg}" stroke="#fff" stroke-width="1.5"/><text y="4.5" text-anchor="middle" font-size="12.5" font-weight="700" fill="${fg}">${esc(t)}</text></g>`; };
const manAt = (x, y, bg = '#ffd23e') => `<g transform="translate(${x} ${y})"><circle r="12" fill="${bg}" stroke="#1b1413" stroke-width="2.5"/><circle cy="-4" r="3.2" fill="#1b1413"/><path d="M-4.5 7c0-9 9-9 9 0z" fill="#1b1413"/></g>`;
// 지도 위의 장면. 나서기 전에는 가게만, 도는 동안은 걸어온 길만, 끝나면 늦지 않을 마지막 때를 함께 보여 준다
// 나서기 전의 지도. 친구는 아직 안 왔으니 점선이다. 가게 이름과 친구의 말은 위아래 네 가지 자리 가운데 가장 덜 겹치는 곳에 둔다
const clampX = (x, y, w, h) => { const e = Math.max(0, Math.sqrt(Math.max(0, R * R - (Math.abs(y) + h / 2) ** 2)) - w / 2 - 3); return Math.max(-e, Math.min(e, x)); };
const before = (p, name) => {
  const [sx, sy] = line(p[6])[0], [hx, hy] = at(0, 0), [mx, my] = outway(p)[0], x = me ? hx : hx + 21, y = hy - 30, nw = name.length * 11.5 + 12, w = 152;
  const people = [[x, y, 40, 40], me ? [mx, my, 28, 28] : [hx - 21, y, 40, 40], [hx, hy, 70, 18]];
  const hit = (a, b) => Math.max(0, (a[2] + b[2]) / 2 - Math.abs(a[0] - b[0])) * Math.max(0, (a[3] + b[3]) / 2 - Math.abs(a[1] - b[1]));
  const out = a => Math.max(0, Math.hypot(Math.abs(a[0]) + a[2] / 2, Math.abs(a[1]) + a[3] / 2) - R) * 40;
  const all = [-21, 21].flatMap(d => [y - 44, hy + 33].map((by, low) => {
    const n = [clampX(sx, sy + d, nw, 20), sy + d, nw, 20], b = [clampX(x, by, w, 30), by, w, 30];
    return { d, by, low, bx: b[0], bad: out(n) + out(b) + hit(n, b) * 3 + hit(b, [sx, sy, 18, 18]) * 3 + people.reduce((s, q) => s + hit(n, q) + hit(b, q), 0) + (d < 0 == sy <= hy ? 0 : 1) + low * .5 };
  }));
  const { d, by, low, bx } = all.reduce((a, b) => b.bad < a.bad ? b : a), c = Math.max(bx - w / 2 + 12, Math.min(bx + w / 2 - 12, x));
  const tail = (r, h, o) => low ? `M${c - r} ${by - o}l${r}-${h} ${r} ${h}z` : `M${c - r} ${by + o}l${r} ${h} ${r}-${h}z`;
  return `${me ? '' : big1(hx - 21, y)}${big1(x, y, '#fff', 1)}<circle cx="${sx}" cy="${sy}" r="7" fill="#1b1413" stroke="#fff" stroke-width="3"/>${tagAt(sx, sy + d, name, '#fff', '#1b1413')}<path d="${tail(6, 10, 13)}" fill="#fff" stroke="#1b1413" stroke-width="2.5"/><rect x="${bx - w / 2}" y="${by - 15}" width="${w}" height="30" rx="4" fill="#fff" stroke="#1b1413" stroke-width="2.5"/><path d="${tail(5, 8, 12)}" fill="#fff"/><text x="${bx}" y="${by + 5.5}" text-anchor="middle" font-size="16" font-weight="700" fill="#1b1413">${hm(T)}에 봐. 늦지 마!</text>`;
};
const big1 = (x, y, bg, dash) => `<g${dash ? ' stroke-dasharray="4 3"' : ''} transform="translate(${x} ${y}) scale(1.5) translate(${-x} ${-y})">${manAt(x, y, bg)}</g>`;
function tripDraw() {
  const g = $('tg'); if (!g) return;
  if (!trip || sel) { g.innerHTML = ''; return; }
  const T = sT(), p = trip.p, G = go(p), t = clock ?? 0, out = outway(p), home = line(p[6]), [sx, sy] = home[0], [hx, hy] = at(0, 0), on = run || done;
  const pin = c => `<circle cx="${sx}" cy="${sy}" r="7" fill="${c}" stroke="#fff" stroke-width="3"/>`;
  if (!on) { g.innerHTML = before(p, short(trip.name)); return; }
  const d = L => 'M' + L.map(a => a[0].toFixed(1) + ' ' + a[1].toFixed(1)).join('L'), way = (L, c) => `<path d="${d(L)}" fill="none" stroke="#fff" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/><path d="${d(L)}" fill="none" stroke="${c}" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>`;
  const turned = act?.t ?? Infinity, f = done ? 1 : act ? Math.min(1, (t - act.t) / act.b) : 0, went = part(out, Math.min(t, turned) / G);
  const back = !act ? null : act.t >= G ? home : me ? [went.at(-1), [hx, hy]] : [...went].reverse();
  const there = back && f >= 1, [x, y] = there ? [hx - 15, hy - 23] : back ? along(back, f) : went.at(-1), over = t > T, c = over ? '#d81e1e' : '#1b1413';
  const eat = !act && t >= G ? Math.min(1, (t - G) / STAY[p[1]]) : 0, up = sy <= hy ? -1 : 1;
  const word = act ? '돌아가는 중' : t < G ? '가는 중' : `${Math.floor(t - G)}분째 ${p[1] ? '먹는 중' : '마시는 중'}`, tip = done && done.l > 0 ? lastTurn(p) : null;
  // 바늘은 나선 뒤 지난 시간을 가리키고, 약속을 넘기면 끝이 빨개진다
  $('hand').setAttribute('transform', `rotate(${Math.min(t, 89.9) / MAX * 360})`); $('hand').setAttribute('color', over ? '#d81e1e' : '#22304f');
  g.innerHTML = `${arc(0, Math.min(t, T), '#1b1413')}${arc(T, t, '#d81e1e')}<g clip-path="url(#cut)">${way(went, '#1b1413')}${back ? way(part(back, f), c) : ''}</g>${pin(c)}${tagAt(sx, sy + up * 21, short(trip.name), '#fff', '#1b1413')}`
    + (tip == null ? '' : tip >= G ? tagAt(sx, sy - up * 19, `${sh(Math.floor(tip))}에는 일어났어야`, '#d81e1e', '#fff') : (([a, b]) => `<circle cx="${a}" cy="${b}" r="7" fill="#fff" stroke="#d81e1e" stroke-width="4"/>${tagAt(a, b + 20, `${sh(Math.floor(tip))}에는 돌아섰어야`, '#d81e1e', '#fff')}`)(spot(p, tip)))
    + (t >= T ? manAt(hx + 15, hy - 23, '#fff') + (run ? tagAt(hx + 15, hy - 49, TALK.findLast(([m]) => t >= T + m)[1], '#fff', '#1b1413') : '') : '') + manAt(x, y) + (!act && t >= G ? `<circle cx="${x}" cy="${y}" r="17" fill="none" stroke="#fff" stroke-width="7"/><circle cx="${x}" cy="${y}" r="17" fill="none" stroke="#d81e1e" stroke-width="5" pathLength="100" stroke-dasharray="${100 - eat * 100} 100" transform="rotate(-90 ${x} ${y})"/>` : '')
    + (there || act && Math.hypot(x - hx, y - hy) < 75 ? '' : tagAt(x, y - up * (!act && t >= G ? 31 : 25), `${sh(Math.floor(t))} ${word}`, over ? '#d81e1e' : '#1b1413', '#fff'));
}
const ate = (p, e) => `${e}분 ${p[1] ? '먹고' : '마시고'}`, came = l => l > 0 ? `${l}분 지각` : l ? `${-l}분 일찍 도착` : '딱 맞춰 도착';
// 끝난 뒤의 한마디. [무엇을 했나, 어떻게 했어야 하나]
const did = p => done.door ? `${ate(p, done.eat)} ${came(done.l)}` : `가게에 닿기 전에 돌아서서 ${came(done.l)}`;
const dared = p => !!dare && key(p) == dare.k;
function verdict(p) {
  const { eat, l, door } = done, tip = lastTurn(p), best = tip == null ? 0 : Math.floor(tip - go(p)), all = STAY[p[1]], eats = p[1] ? '먹어도' : '마셔도';
  // 내 위치에서 나섰으면 친구와 조건이 달라 견주지 않는다
  if (dared(p) && dare.eat <= all && !me) {
    const [a, b] = [[eat, l], [dare.eat, dare.l]].map(([e, l]) => l > 0 ? -l : 1 + e);
    return [`나 ${did(p)}. 친구 ${dare.eat ? ate(p, dare.eat) : '못 먹고'} ${came(dare.l)}.`, (a == b ? '친구와 똑같아요.' : a > b ? '친구보다 잘했어요.' : '친구가 더 잘했어요.') + (best < 1 ? '' : ` ${best}분까지는 ${eats} 제시간이에요.`)];
  }
  return [did(p) + (l > 0 ? '이에요.' : '했어요.'), tip == null ? '가게에 안 들르고 바로 가도 늦는 시간이에요.' : best < 1 ? '제시간에는 한 입도 못 먹는 곳이에요.' : best >= all ? `${all}분 다 ${eats} 제시간이에요.` : l <= 0 && door && eat >= best ? `여기서는 ${best}분이 끝이에요. 제일 잘했어요.` : l <= 0 ? `${best}분까지는 ${eats} 제시간이에요.` : `늦지 않으려면 ${best}분만 ${p[1] ? '먹고' : '마시고'} 일어나야 해요.`];
}
function tripShow() {
  const pool = tripPool(), d = dare && pool.find(x => dared(x.p)), T = sT();
  const keepIt = trip && (pool.find(x => x.p == trip.p) || done && !tab && !only && base0.Z == Z && base0.D == D[s] && trip);
  const was = trip?.p; trip = keepIt || d || choose1(0);
  if ((run || done) && trip?.p != was) halt();
  $('trip').hidden = $('chat').hidden = !trip;
  $('stage').classList.toggle('going', !!run); // 걷는 동안은 시계와 가 보기 단추가 한 화면에 들어오게 추천 단추를 접는다
  if (!trip) return;
  const p = trip.p, t = clock ?? 0, [v, w] = done ? verdict(p) : [], sent = dared(p);
  $('tq').innerHTML = `<small>${sent ? '친구가 보낸 가게' : esc(trip.who)}${p[4] && p[8] ? ` <a href="https://www.genrank.com/ko-kr/e/${encodeURIComponent(p[8])}" target="_blank" rel="noopener">GenRank ↗</a>` : ''}</small><b>${esc(trip.name)}</b>${done ? `<strong>${esc(v)}</strong><i>${esc(w)}</i>` : `<q>${esc(trip.line)}</q>${Z || TOLD.test(p[7][1]) ? '' : `<i>${CFG.NOTE}</i>`}`}`;
  $('tnext').hidden = pool.length < 2;
  const said = run || done ? TALK.filter(([m]) => t >= T + m && (m >= 0 || T + m > 0)) : [];
  const L = said.slice(done ? -2 : -3).map(([m, x]) => [m ? m < 0 ? `${-m}분 전` : `${m}분 지남` : '약속 시각', x]);
  if (done) L.push(['나', done.l > 0 ? '미안!! 방금 왔어' : '나 벌써 와 있지', 1]);
  else if (!run) L.push(['친구', sent ? '나는 해 봤어. 너도 해 봐' : T > 15 ? '나 아직 집이야' : '나 가는 중이야']);
  const html = L.map(([m, x, mine], i) => `<li class="${mine ? 'mine' : ''}${run && i == L.length - 1 ? ' now' : ''}"><small>${m}</small>${esc(x)}</li>`).join('');
  if ($('chat').innerHTML != html) $('chat').innerHTML = html;
  const tell = done ? `${badge(done.l)}. ${v} ${w}` : !run ? '' : act ? '돌아가는 중' : t < go(p) ? `${trip.name}에 가는 중` : '가게 도착';
  if ($('tsay').textContent != tell) $('tsay').textContent = tell;
  tripTick();
  const two = !!done; if ($('tsend').hidden = !two) $('tsend').textContent = '친구도 시키기';
  $('play').textContent = done ? '다시 하기' : !run ? '▶ 가 보기' : act ? '■ 건너뛰기' : t < go(p) ? '돌아서기' : `그만 ${p[1] ? '먹고' : '마시고'} 일어나기`;
}
// 도장 자리. 도는 동안은 약속까지 남은 분을 세고, 끝나면 도장을 찍는다
function tripTick() {
  const T = sT(), e = $('tstamp'), m = clock == null ? 0 : Math.ceil(T - clock - 1e-6), over = clock > T;
  const x = done ? badge(done.l) : !run ? '몇 분 지각?' : !over ? `약속 ${m}분 전` : `${Math.ceil(clock - T)}분 지각`;
  if (e.textContent != x) e.textContent = x;
  e.className = `stamp${done ? done.l > 0 ? '' : ' fine' : run ? ` live${over ? ' over' : ''}` : ''}`;
}
const calm = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
// 걷는 길이 지도에 꽉 차게 당긴다
// mid를 주면 지도 한가운데는 그대로 두고 확대만 한다
const zoomTo = (p, mid) => {
  const o = D[s], L = [...line(p[6]), ...(me && p.mine?.() ? line(p.mine()) : [])].map(([x, y]) => [x / R * o.v + o.c[0], o.c[1] - y / R * o.v]);
  const xs = L.map(a => a[0]), ys = L.map(a => a[1]), c = mid || [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2];
  return { c, v: Math.min(o.v, Math.max(o.v / (mid ? 7 : 2.6), Math.max(...L.map(a => Math.hypot(a[0] - c[0], a[1] - c[1]))) * (mid ? 1.3 : 1.45))) };
};
// 1분을 몇 ms로 보여 줄까. 갈 때 7초, 먹을 때 9초, 올 때 4초 안팎이라 끝까지 있어도 20초다
const pace = (p, t) => act ? Math.min(400, 4200 / Math.max(1, act.b)) : t < go(p) ? Math.min(600, 7000 / go(p)) : 9000 / 30;
function turnBack() {
  if (!run || !trip || performance.now() - run < 500) return;
  if (act) { if (performance.now() - act.at > 500) finish(); return; }
  act = { t: clock, b: Math.max(.01, backMin(trip.p, clock)), at: performance.now() };
  thud(3); tripShow(); tripDraw();
}
function finish() {
  const p = trip.p, G = go(p), all = act.t + act.b;
  const l = Math.ceil(all - sT() - 1e-6), e = Math.max(0, act.t - G);
  // 늦었으면 먹던 1분도 먹은 것으로 세야 `13분 먹고 지각, 13분만 먹어야`가 되지 않는다
  done = { l, eat: l > 0 ? Math.ceil(e - 1e-6) : Math.floor(e + 1e-6), door: act.t >= G, at: performance.now() };
  run = 0; clock = all; draw(); thud(6); frame();
  if (done.l > 0) $('tstamp').classList.add('hit');
}
// 건너뛰기를 두 번 눌러도 그 자리에 나온 단추가 눌리지 않게
const justDone = () => done && performance.now() - done.at < 500;
function play() {
  if (!trip) return;
  if (run) return turnBack();
  if (justDone()) return;
  wake(); if (dared(trip.p) && T != dare.T) { const k = trip; plan(dare.T); trip = k; }
  halt(); const from = near || D[s]; near = null; const id = run = performance.now(), p = trip.p, o = D[s], v1 = zoomTo(p); base0 = { T, n: now(), Z, D: o }; clock = 0; view = calm() ? v1 : { c: [...from.c], v: from.v };
  draw();
  let last = id, n = 0, phase = '';
  const step = now1 => {
    if (run != id) return;
    const dt = Math.min(100, Math.max(0, now1 - last)), k = calm() ? 1 : Math.min(1, (now1 - id) / 600), z = 1 - (1 - k) ** 3; last = now1;
    if (view.v != v1.v || view.c[0] != v1.c[0]) { view = k == 1 ? v1 : { c: [0, 1].map(i => from.c[i] + (v1.c[i] - from.c[i]) * z), v: from.v + (v1.v - from.v) * z }; dial(); }
    clock += dt / pace(p, clock);
    const E = go(p) + STAY[p[1]];
    if (!act && clock >= E) { clock = E; act = { t: E, b: walk(p), at: now1 }; }
    if (act && clock >= act.t + act.b) { finish(); return; }
    if (!calm() || Math.floor(clock) != Math.floor(clock - dt / pace(p, clock))) tripDraw();
    tripTick();
    const m = TALK.filter(([m]) => clock >= sT() + m).length, f = act ? 'back' : clock < go(p) ? 'go' : 'eat';
    if (m != n || f != phase) { if (m != n) navigator.vibrate?.(15); n = m; phase = f; tripShow(); }
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
// 도는 동안 시계와 단추가 함께 보이게 맞춘다. 화면이 낮아 다 안 들어가면 단추 쪽에 맞춘다
function frame() {
  const a = $('map').getBoundingClientRect(), b = $('trip').getBoundingClientRect(), up = 10 + (window.jigakAlarm?.height() || 0), top = Math.min(a.top, b.top), low = Math.max(a.bottom, b.bottom);
  const d = low - top + up + 10 > innerHeight ? b.bottom - innerHeight + 10 : top < up ? top - up : low > innerHeight - 10 ? Math.min(low - innerHeight + 56, top - up) : 0;
  if (Math.abs(d) > 1) scrollBy({ top: d, behavior: calm() ? 'auto' : 'smooth' });
}
$('play').addEventListener('click', () => { const was = run; play(); if (run && !was) frame(); });
// 친구에게 같은 가게, 같은 시간을 보낸다. 내 위치에서 나섰으면 조건이 달라 내 기록은 싣지 않는다
$('tsend').addEventListener('click', async e => {
  if (!done || !trip || justDone()) return;
  const p = trip.p, T = sT(), b = e.currentTarget, far = Math.hypot(p[2], p[3]) > 1300 * .95 || walk(p) * 2 + STAY[p[1]] > 88;
  // 친구 화면에서도 열리는 가게만 이어서 해 보게 한다. 아니면 결과만 말한다
  if (!D[s].p.includes(p) || !p[4] || !p[7] || far || T < MIN || T > MAX) return share(b, `AI 말대로 ${trip.name} 가 봤더니 ${did(p)}. ${D[s].st} 약속 ${T}분 전에 나섰어`, page());
  await share(b, `AI가 추천한 ${trip.name}, ${D[s].st} 약속 ${T}분 전에 나서 봤어. 너는 안 늦고 올 수 있어?`, `${location.origin}${custom ? '/' : `/${D0.at}/`}#${T}${custom ? code(P) : ''}~!${key(p)}${me ? '' : `.${done.eat}.${done.l}`}`);
});
$('trip').addEventListener('click', e => { const b = e.target.closest('#tnext'); if (!b) return; const y = b.getBoundingClientRect().top; halt(); tick(); dare = null; trip = choose1(1); draw(); scrollBy(0, b.getBoundingClientRect().top - y); }); // 추천 단추가 다시 펴져도 누르던 자리를 지킨다
const pt = (m, r) => { const a = m / MAX * 2 * Math.PI; return [Math.sin(a) * r, -Math.cos(a) * r]; };
const cam = () => view || near || D[s];
const at = (x, y) => [(x - cam().c[0]) / cam().v * R, (cam().c[1] - y) / cam().v * R];
const xy = p => { let [x, y] = at(p[2], p[3]), h = Math.hypot(x, y), m = R - 5; return h > m ? [x / h * m, y / h * m] : [x, y]; };
const way = () => {
  const p = sel; if (!p) return '';
  const c = !there(p) && late(p) > 0 ? '#d81e1e' : '#0b5bd3', [x, y] = xy(p);
  const drawPath = (q, k) => {
    if (!q) return ''; let t = '';
    for (let i = q.length - 2; i >= 0; i -= 2) { const [a, b] = at(q[i], q[i + 1]); t += `${a.toFixed(1)} ${b.toFixed(1)} `; }
    return `<path d="M${t}" fill="none" stroke="#fff" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/><path class="way" pathLength="1" d="M${t}" fill="none" stroke="${k}" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>`;
  };
  return `<g clip-path="url(#cut)">${me && p.mine ? drawPath(p.mine(), '#1b1413') : ''}${drawPath(p[6], c)}</g><circle cx="${x}" cy="${y}" r="8" fill="${c}" stroke="#fff" stroke-width="3"/>`;
};

// 분침. 지도 위의 사람과 가게보다 아래에 그린다
const hand = m => `<g id="hand" color="#22304f" transform="rotate(${m / MAX * 360})"><path d="M-3.400 24L-2-88h4L3.400 24z" fill="#22304f"/><path d="M0-150L4.500-124 2-108h-4L-4.500-124z" fill="currentColor"/><circle cy="-98" r="9" fill="none" stroke="currentColor" stroke-width="3.4"/><circle r="8" fill="#22304f"/><circle r="3" fill="#e3b963"/></g>`;

function dial() {
  near = null; if (trip && !sel && !Z && !run && !done) near = zoomTo(trip.p, D[s].c);
  const t0 = Math.min(T, 89.9), [hx, hy] = pt(t0, 162), [ex, ey] = pt(t0, 175), big = t0 > MAX / 2 ? 1 : 0;
  const nt = short(D[s].st), lw = Math.max(54, nt.length * 12 + 10), [px, py] = xy([0, 0, 0, 0]);
  let t = '<circle r="174" fill="none" stroke="#3a2415" stroke-width="5" stroke-dasharray="1 ' + (174 * 2 * Math.PI / MAX - 1) + '" stroke-dashoffset=".5" transform="rotate(-90)"/>';
  for (let m = 0; m < MAX; m += 5) {
    if (m % 15) { const [a, b] = pt(m, 175), [c, d] = pt(m, 169); t += `<path d="M${a} ${b}L${c} ${d}" stroke="#3a2415" stroke-width="2.4"/>`; }
    else if (Math.min(Math.abs(m - t0), MAX - Math.abs(m - t0)) > 5) { const [e, f] = pt(m, 163); t += `<text class="num" x="${e}" y="${f + 6}" text-anchor="middle" font-size="16.5" font-weight="700" fill="#2b1a0f">${m || 90}</text>`; }
  }
  // 나서기 전 첫 지도에는 갈 수 있는 원과 가게 점을 그리지 않는다. 추천을 받거나 답을 붙여 넣으면 나온다
  const o = D[s], V = seen(), on = run || done || trip && !sel && !Z;
  const pts = on ? '' : o.p.map((p, i) => {
    if (!V.has(i)) return '';
    const [x, y] = xy(p), l = late(p) > 0;
    if (!p[4]) return `<circle cx="${x}" cy="${y}" r="5" fill="#6d6260" stroke="#fff" stroke-width="1.5"/>`;
    return l && Math.hypot(p[2] - o.c[0], p[3] - o.c[1]) > o.v * 1.02 ? '' : l
      ? `<path d="M${x - 3.8} ${y - 3.8}l7.6 7.6m0-7.6l-7.6 7.6" stroke="#d81e1e" stroke-width="2.5" stroke-linecap="round"/>`
      : `<circle cx="${x}" cy="${y}" r="6" fill="#0b5bd3" stroke="#fff" stroke-width="1.5"/>`;
  }).join('');
  $('under').innerHTML = `<circle r="177" fill="#fdf7e6"/><path d="M0 0L0-175A175 175 0 ${big} 1 ${ex} ${ey}Z" fill="#f0d9a4"/>${t}<circle r="${R + 3}" fill="#8f5f1e"/><circle r="${R + 1}" fill="#3a2415"/><circle r="${R}" fill="#f5ecd9"/><clipPath id="cut"><circle r="${R}"/></clipPath>${on ? '' : area(0, 'fill="#fffdf6"')}`;
  if (shown != D[s]) {
    shown = D[s];
    $('road').innerHTML = `<path d="${D[s].r}" stroke="#dccbaa" stroke-width="9"/><path d="${D[s].m}" stroke="#c4ab80" stroke-width="22"/>`;
  }
  $('road').setAttribute('transform', `scale(${R / cam().v}) translate(${-cam().c[0]} ${cam().c[1]})`);
  $('over').innerHTML = `${hand(t0)}${on ? '' : area(0, 'fill="none" stroke="#0b5bd3" stroke-width="3"')}${!on && reach(1) > 14 ? area(1, 'fill="none" stroke="#0b5bd3" stroke-width="2" stroke-dasharray="5 5"') : ''}<g opacity="${sel || Z?.length || trip ? .4 : 1}">${pts}</g>${Z?.length && !on ? `<g opacity="${sel ? .25 : trip ? .5 : 1}">${Z.map(z => { if (!z.p) return ''; const [x, y] = xy(z.p); return late(z.p) > 0 ? `<path d="M${x - 6} ${y - 6}l12 12m0-12l-12 12" stroke="#fff" stroke-width="8" stroke-linecap="round"/><path d="M${x - 6} ${y - 6}l12 12m0-12l-12 12" stroke="#d81e1e" stroke-width="4" stroke-linecap="round"/>` : `<circle cx="${x}" cy="${y}" r="8.5" fill="#0b5bd3" stroke="#fff" stroke-width="2.5"/>`; }).join('')}</g>` : ''}${way()}<g id="tg"></g><g id="stl" transform="translate(${px} ${py})"><rect x="${-lw / 2}" y="-9" width="${lw}" height="18" rx="2" fill="#1b1413"/><text y="4.5" text-anchor="middle" font-size="12" font-weight="700" fill="#fff">${esc(nt)}</text></g>${me ? (([x, y]) => `<circle cx="${x}" cy="${y}" r="13" fill="#1b1413" stroke="#fff" stroke-width="3"/><text x="${x}" y="${y + 4.5}" text-anchor="middle" font-size="12" font-weight="700" fill="#fff">나</text>`)(xy([0, 0, ...me])) : ''}<circle cx="${hx}" cy="${hy}" r="17" fill="#1b1413" stroke="#e3b963" stroke-width="3.5"/><text x="${hx}" y="${hy + 6}" text-anchor="middle" font-size="${T > 99 ? 14 : 16}" font-weight="700" fill="#fff">${T > 999 ? '90+' : T}</text>`;
  tripDraw();
  $('dial').setAttribute('aria-valuenow', Math.max(MIN, Math.min(MAX, T)));
  $('dial').setAttribute('aria-valuetext', `${hm(T)} 약속, ${T}분 남음`);
  if (document.activeElement != $('at')) $('at').value = hm(T);
}

function thud(n) {
  if (!ac || performance.now() - lastHit < 70) return;
  lastHit = performance.now();
  const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain();
  o.frequency.setValueAtTime(170, t); o.frequency.exponentialRampToValueAtTime(48, t + .1);
  g.gain.setValueAtTime(Math.min(.55, .25 + n * .05), t); g.gain.exponentialRampToValueAtTime(.001, t + .14);
  o.connect(g).connect(ac.destination); o.start(t); o.stop(t + .15); navigator.vibrate?.(12);
}

const fit = t => {
  let best = [0];
  for (let m = 3; m < 10; m++) {
    const L = []; let cut = 1;
    for (let w of t.split(' ')) {
      if (L.length && L.at(-1).length + 1 + w.length <= m) { L[L.length - 1] += ' ' + w; continue; }
      for (; w.length > m; w = w.slice(m)) { L.push(w.slice(0, m)); cut *= .6; }
      L.push(w);
    }
    const k = Math.max(...L.map(x => x.length)), q = Math.min(88 / k, 84 / L.length, 32), z = q < 15 ? q / 3 : q * cut;
    if (z > best[0]) best = [z, k, L];
  }
  return best.slice(1);
};
const slip = (x, i, l, tight) => {
  const [m, L] = fit(x[0]), p = `<b>${L.map(esc).join(' <br>')}</b><span class="stamp${tight ? ' tight' : ''}">${badge(l)}</span>`;
  const c = `paper ${l > 0 ? 'late' : 'ok'}${x[4] ? '' : ' plain'}`, r = `style="--r:${[-2, 1.5, -1, 2, -1.5, 1][i % 6]}deg;--m:${m};--c:${L.length}"`;
  if (only?.length) return `<li><button data-i="${i}" class="${c}" ${r}>${p}</button><span class="tape" aria-hidden="true"><i></i></span></li>`;
  if (off.has(x[8])) return `<li><button class="back" data-d="${i}" aria-label="${esc(x[0])} 도로 붙이기">${esc(x[0])}</button>${torn == x[8] ? `<span class="${c} fall" aria-hidden="true" ${r}>${p.replace(/b>/g, 'strong>')}</span>` : ''}</li>`;
  return `<li><button data-i="${i}" class="${c}" ${r}>${p}</button><button class="drop" data-d="${i}" aria-label="${esc(x[0])} 떼기"><i>떼기</i></button></li>`;
};
const rip = () => {
  if (!ac) return;
  const n = ac.sampleRate * .2 | 0, b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 2 * (.5 + .5 * Math.sin(i / 90));
  const src = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  f.type = 'highpass'; f.frequency.value = 1400; g.gain.value = .3;
  src.buffer = b; src.connect(f).connect(g).connect(ac.destination); src.start(); navigator.vibrate?.(18);
};
const badge = l => l > 0 ? `${l}분 지각` : (l === 0 ? '딱 맞음' : (l >= -3 ? `${-l}분 아슬` : `${-l}분 여유`));
const day = w => w.replace(/\d+-0?(\d+)-0?(\d+)/, '$1월 $2일');
const links = (max = 2) => (D[s].from || [STS.find(x => x[0] == D0.at)]).slice(0, max).flatMap(([, g, q, cafe = 1, wk]) => [...cafe ? [['cafes', '카페']] : [], ['dining', '맛집']].map(([c, t]) => `<a href="https://www.genrank.com/ko-kr/q/places-${c}--${g}" target="_blank" rel="noopener">${cafe && c == 'dining' ? '' : q + ' '}${t} ↗</a>${wk && wk != WEEK ? `(${day(wk)} 주)` : ''}`)).join(' · ');
const ask1 = () => links().match(/https:[^"]*places-dining[^"]*/)?.[0] || 'https://www.genrank.com/ko-kr/c/places-dining';
const span = m => m < 60 ? m + '분' : `${m / 60 | 0}시간${m % 60 ? ` ${m % 60}분` : ''}`;
const seen = () => {
  const p = D[s].p, V = new Set(p.keys());
  for (const k of [0, 1]) {
    const on = p.filter(x => x[1] == k && x[4] && late(x) <= 0).length, far = x => go(x) + walk(x);
    const keepList = on < 6 ? p.filter(x => x[1] == k && !x[4] && late(x) <= 0).sort((a, b) => far(a) - far(b)).slice(0, 12 - on) : [];
    p.forEach((x, i) => { if (x[1] == k && !x[4] && !keepList.includes(x) && !only?.includes(x)) V.delete(i); });
  }
  return V;
};

// 지난주 답에는 없다가 이번 주에 새로 나온 가게
const isNew = p => !custom && !!D0.nw?.includes(p[8]), newOk = () => D[s].p.filter(p => isNew(p) && late(p) <= 0);
const inTab = p => tab == 3 ? isNew(p) : p[1] == (tab == 2 ? 0 : 1);

// 지각이면 빨간 글씨로 적는다
const setBig = t => { $('big').textContent = t; $('big').classList.toggle('late', /지각/.test(t)); };
function draw() {
  later(); if (tab == 3 && !newOk().length) tab = 1; // 새로 뜬 곳이 없는 장소로 옮기면 밥집부터
  const p = D[s].p, L = p.map(x => late(x)), V = seen(), ai = p.filter(x => x[4]);
  const n = ai.filter(x => late(x) > 0).length, ok = ai.length - n, plain = [...V].filter(i => !p[i][4]).length, rec = only?.length;
  tripShow(); dial();
  setBig(!p.length ? '추천할 곳이 없어요' : !ai.length ? plain ? `가까운 가게 ${plain}곳 제시간` : '지금 가면 전부 지각' : !ok ? `AI 추천 ${ai.length}곳 전부 지각`.replace('AI 추천 ', D[s] == D0 ? '' : 'AI 추천 ') : n ? `${ai.length}곳 중 ${n}곳 지각` : `${ai.length}곳 모두 제시간`);
  $('sub').textContent = T > 0 ? `${hm(T)} ${D[s].st} 약속까지 ${span(T)} (카페 15분, 밥집 30분 있을 때)${plain && ai.length ? `\n가까운 가게 ${plain}곳은 제시간` : ''}` : `${D[s].st} 약속 시간이 됐어요`;
  $('from').innerHTML = ai.length && !Z ? `GenRank.com 원본: ${links(99)}` : '';
  $('rec').hidden = !p.length; $('box').hidden = !p.length || !tab && !only; $('tabs').hidden = !!rec;
  const kind = tab == 2 ? 0 : 1, mine = x => rec ? only.includes(x) : inTab(x);
  const live = k => p.filter((x, i) => V.has(i) && x[1] == k && L[i] <= 0).length, all = tab == 3 ? newOk().length : live(kind), nn = newOk().length;
  $('tabs').innerHTML = [[1, '밥집', 1], [2, '카페', 0]].map(([i, x, k]) => `<button data-i="${i}" aria-pressed="${tab != 3 && kind == k}">${x} ${live(k)}</button>`).join('') + (nn ? `<button data-i="3" aria-pressed="${tab == 3}">새로 뜬 곳 ${nn}</button>` : '');
  const ns = D[s].p.filter(isNew).length;
  $('newly').hidden = !nn || !!Z || !!rec;
  if (nn) $('newly').innerHTML = `${day(WEEK)} 주, ${esc(D0.q)}에 새로 뜬 곳 <b>${ns}곳</b> 중 ${nn}곳은 제시간`;
  let cut = 0;
  const S = p.map((x, i) => !mine(x) || !V.has(i) || !rec && L[i] > 0 ? '' : (!x[4] && !cut++ ? '<li class="cut">AI 추천은 아니지만 가까운 곳</li>' : '') + slip(x, i, L[i], L[i] <= 0 && L[i] >= -3)).join('');
  const other = live(1 - kind);
  const minBefore = Math.min(...p.map((x, i) => x[1] == kind ? L[i] + T : 999));
  $('list').innerHTML = S || renderEmptyRecommendation(kind, other, minBefore);
  $('list').className = S ? 'wall' : ''; torn = null;
  const left = p.filter((x, i) => V.has(i) && inTab(x) && L[i] <= 0 && !off.has(x[8])), gone = all - left.length;
  $('pick').hidden = !S && !only;
  $('pick').innerHTML = rec
    ? `<p><b>${only.length}곳만 남겨 보냈어요.</b> 하나 골라 답해 주세요.</p><button data-a="all">전체 보기</button>`
    : `<p>${only ? '받은 가게가 이번 주 목록에 없어요. ' : ''}${!all ? '' : !left.length ? '다 뗐어요.' : gone ? `${gone}곳 뗐어요.` : '싫은 곳은 떼세요.'}</p>${gone ? '<button data-a="undo">다시 붙이기</button>' : ''}${left.length ? `<button data-a="send" class="pri">남은 ${left.length}곳 보내기</button>` : ''}`;
  stamps();
  const hits = prev ? L.filter((l, i) => l > 0 && prev[i] <= 0).length : 0;
  if (hits) { thud(hits); const g = $('big'); g.classList.remove('pop'); void g.offsetWidth; g.classList.add('pop'); }
  prev = L;
  $('note').innerHTML = `카페 15분, 밥집 30분 머무는 기준이며 실제 도로를 따라 1분에 ${WALK}m로 잽니다(신호 대기 제외, 여유 3분 이내면 '아슬'로 표시). 가게는 약속 장소에서 직선 2km 안만 셌어요. 제시간에 다녀올 AI 추천이 적으면 정부 상가정보에서 가까운 밥집과 카페를 더 보여 주고, AI 추천이 아니라고 적어요. 영업시간은 확인하지 않아요. 파란 원은 어림이에요. 가게 위치: 소상공인시장진흥공단 상가정보, Overture Maps. 길과 역: OpenStreetMap, Overture Maps. 추천 가게는 ${WEEK.replace(/(\d+)-0?(\d+)-0?(\d+)/, '$1년 $2월 $3일')} 주에 AI 6곳이 ${links() || 'GenRank'} 질문에 답한 곳이고, 위치를 찾은 곳만 셌어요(세 곳 중 두 곳쯤). 매주 월·수 새벽 GitHub Actions(.github/workflows/weekly.yml)가 새 답으로 자동 갱신합니다. 출처: <a href="${ask1()}">GenRank.com</a>`;
  $('src').innerHTML = `출처: <a href="${ask1()}" target="_blank" rel="noopener">GenRank.com</a> · ${WEEK.replace(/\d+-0?(\d+)-0?(\d+)/, '$1월 $2일')} 주${links() ? ` · ${links()}` : ''}${plain ? ' · <span style="white-space:nowrap">가까운 가게: 소상공인시장진흥공단</span>' : ''}`;
}

/* ============================================================================
 * 4. AI 답 붙여넣기 검증 & 지각 성적표 PNG 영수증 카드 생성
 * ============================================================================ */
const said = () => {
  const F = Z.filter(z => z.p), n = F.filter(z => late(z.p) > 0).length;
  return !F.length ? '' : n == F.length ? F.length > 1 ? `AI가 말한 ${n}곳 전부 지각` : 'AI 말대로 가면 지각' : n ? `AI가 말한 ${F.length}곳 중 ${n}곳 지각` : F.length > 1 ? `AI가 말한 ${F.length}곳 모두 제시간` : 'AI가 말한 곳, 제시간';
};

function saveReceiptPng(btn) {
  if (!Z?.length) return;
  const rows = Z.slice(0, 10);
  const W = 1080, rowH = 128, H = Math.max(920, 460 + rows.length * rowH + 170);
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d');
  // 종이 영수증 배경
  ctx.fillStyle = '#fffdf6'; ctx.fillRect(0, 0, W, H);
  // 상단 원목색 헤더
  ctx.fillStyle = '#4f2b19'; ctx.fillRect(0, 0, W, 270);
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 32px "Noto Sans KR",sans-serif';
  ctx.fillText('AI 말대로 가면 지각 · 지각 성적표', 64, 88);
  ctx.font = '700 68px "Black Han Sans","Noto Sans KR",sans-serif';
  ctx.fillText(said() || '지각 검증 결과', 64, 178);
  ctx.font = '400 32px "Noto Sans KR",sans-serif';
  ctx.fillStyle = '#fbf1dc';
  ctx.fillText(`${hm(T)} ${P[2]} 약속까지 ${span(T)} · 실제 도로 도보 왕복`, 64, 234);
  // 목록
  let y = 330;
  ctx.strokeStyle = '#1b1413'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(64, y - 34); ctx.lineTo(W - 64, y - 34); ctx.stroke();
  for (const z of rows) {
    const p = z.p, l = p ? late(p) : null;
    ctx.fillStyle = '#1b1413';
    ctx.font = '700 40px "Noto Sans KR",sans-serif';
    ctx.fillText(z.name.slice(0, 16), 64, y + 26);
    ctx.fillStyle = '#5b504e';
    ctx.font = '400 26px "Noto Sans KR",sans-serif';
    const sub = p ? `실제 길 ${p[5]}m (편도 ${Math.ceil(p[5] / WALK)}분) · ${p[1] ? '밥집 30분' : '카페 15분'}` : `${P[2]} 둘레에서 못 찾았어요`;
    ctx.fillText(sub, 64, y + 68);
    // 오른쪽 도장
    if (p) {
      const txt = badge(l);
      ctx.save();
      ctx.translate(W - 210, y + 36);
      if (l > 0) {
        ctx.rotate(-0.09);
        ctx.font = '700 38px "Black Han Sans","Noto Sans KR",sans-serif';
        const tw = ctx.measureText(txt).width;
        ctx.fillStyle = '#ffffff'; ctx.fillRect(-tw / 2 - 22, -32, tw + 44, 56);
        ctx.strokeStyle = '#d81e1e'; ctx.lineWidth = 6; ctx.strokeRect(-tw / 2 - 22, -32, tw + 44, 56);
        ctx.fillStyle = '#d81e1e'; ctx.textAlign = 'center'; ctx.fillText(txt, 0, 10);
      } else {
        ctx.font = '700 36px "Black Han Sans","Noto Sans KR",sans-serif';
        ctx.fillStyle = l >= -3 ? '#9a5400' : '#0b5bd3'; ctx.textAlign = 'center'; ctx.fillText(txt, 0, 10);
      }
      ctx.restore();
    }
    ctx.strokeStyle = '#dfd8d6'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(64, y + 96); ctx.lineTo(W - 64, y + 96); ctx.stroke();
    y += rowH;
  }
  // 하단 푸터
  ctx.fillStyle = '#1b1413'; ctx.fillRect(0, H - 116, W, 116);
  ctx.fillStyle = '#ffd23e'; ctx.font = '700 34px "Noto Sans KR",sans-serif';
  ctx.fillText('ai-jigak.vercel.app', 64, H - 52);
  ctx.fillStyle = '#ffffff'; ctx.font = '400 28px "Noto Sans KR",sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(`출처: GenRank.com (${day(WEEK)} 주)`, W - 64, H - 52);
  cv.toBlob(blob => {
    if (!blob) return;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `ai-jigak-${P[2]}-성적표.png`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1500);
    if (btn) btn.textContent = '성적표 저장했어요';
  }, 'image/png');
}

function stamps() {
  if (!Z) return;
  const t = said(); if (t) setBig(t);
  const lost = Z.filter(z => !z.p).length;
  if (!Z.length || !t && !lost) {
    $('zout').innerHTML = `<p><b>${esc(P[2])} 둘레에서 찾은 가게가 없어요.</b> 약속 장소가 글 속 동네와 같은지 봐 주세요. 가게 이름이 줄 앞에 있으면 더 잘 찾아요.</p>`;
    $('sheet').hidden = false; return;
  }
  $('zout').innerHTML = `<h2 id="zh" tabindex="-1">${t || '찾은 가게가 없어요'}</h2><p>${T > 0 ? `${hm(T)} ${esc(P[2])} 약속까지 ${span(T)}. 가게를 누르면 가는 길이 나와요.` : '약속 시간이 됐어요.'}</p><ul id="zlist"${fresh ? ' class="new"' : ''}>${Z.map((z, i) => {
    const p = z.p, l = p && late(p), alt = p && norm(p[0]) != norm(z.name) ? `지도 이름: ${p[0]}. ` : '';
    const gr = p && p[4] ? `<a class="gr-link" href="https://www.genrank.com/ko-kr/e/${encodeURIComponent(p[8])}" target="_blank" rel="noopener" aria-label="${esc(z.name)} GenRank 원본">GenRank ↗</a>` : '';
    return p
      ? `<li class="${l > 0 ? '' : 'fine'}"><button class="row" data-z="${i}"><span><b>${esc(z.name)}</b><small>${esc(alt + z.line)}</small></span><span class="stamp${l <= 0 && l >= -3 ? ' tight' : ''}" style="--d:${.15 + Math.min(i, 12) * .13}s">${badge(l)}</span></button>${gr}<button class="cutz" data-c="${i}" aria-label="${esc(z.name)} 빼기">×</button></li>`
      : `<li class="lost"><div class="row"><span><b>${esc(z.name)}</b><small>${esc(P[2])} 둘레에서 못 찾았어요</small></span><a href="https://map.kakao.com/link/search/${encodeURIComponent(z.name)}" target="_blank" rel="noopener">지도에서 찾기</a></div><button class="cutz" data-c="${i}" aria-label="${esc(z.name)} 빼기">×</button></li>`;
  }).join('')}</ul><div class="act2"><button class="pri" data-a="rec">제시간에 갈 곳 추천 받기</button>${t ? '<button data-a="card">성적표 그림 저장</button><button data-a="send">결과 보내기</button>' : ''}<button data-a="again">다른 글 붙여넣기</button></div>${links() ? `<p class="asked">이 동네 GenRank.com 원본 질문: ${links()}</p>` : ''}`;
}

let zt = 0;
async function stampAll(move = true) {
  const text = $('said').value, n = ++zt, O = D[s], P0 = P, M0 = me ? M : null;
  if (!norm(text)) { $('zout').innerHTML = '<p>글을 먼저 붙여 넣어 주세요.</p>'; return; }
  $('zout').innerHTML = '<p>가게를 찾는 중이에요.</p>';
  const slow = startSlowTimer(() => n == zt, () => { $('zout').innerHTML = '<p>가게 이름을 받는 중이에요. 연결이 느립니다.</p>'; });
  try {
    const F = jigakPaste.find(text, jigakPaste.book([
      ...await jigakMap.around(P0),
      ...O.p.filter(p => p[4]).map(p => [p[0], p[1], P0[0] + p[3] / 110950, P0[1] + p[2] / (111320 * Math.cos(P0[0] * Math.PI / 180)), p[4], Math.hypot(p[2], p[3]), p[7], p[8]])
    ], P0[2])).slice(0, 30);
    const own = F.map(f => f.shop && O.p.find(p => p[8] == f.shop[7]) || null);
    const X = F.filter((f, i) => f.shop && !own[i]);
    const o = X.length ? await jigakMap.make(P0, M0, X.map(f => f.shop)) : null;
    if (n != zt || O != D[s]) return;
    Z = F.map((f, i) => ({ name: f.name, line: f.line, p: f.shop ? own[i] || o.p.find(p => p.z == X.indexOf(f)) : null }));
  } catch {
    if (n == zt) $('zout').innerHTML = renderPasteFailure();
    return;
  } finally { clearTimeout(slow); }
  if (Z.some(z => z.p)) setRecentPaste(P0, text, said());
  $('sheet').hidden = Z.some(z => z.p); tab = 0; only = null; fresh = true; draw(); fresh = false;
  const k = Z.filter(z => z.p && late(z.p) > 0).length;
  if (k) for (let i = 0; i < Math.min(k, 6); i++) setTimeout(() => thud(3), 260 + i * 130);
  if (move && Z.length) {
    $('paste').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
    $('zh')?.focus({ preventScroll: true });
  }
}

const shut = () => { zt++; Z = null; $('zout').innerHTML = ''; $('sheet').hidden = false; $('paste').hidden = true; $('ex').hidden = !$('exl'); $('ask').setAttribute('aria-expanded', false); chips(); };
const demo = () => {
  const G = {};
  for (const p of D[s].p) if (p[4] && p[7] && norm(p[7][1]).includes(norm(p[0]).slice(0, 3))) (G[p[7][0]] ??= []).push(p[7][1]);
  return Object.entries(G).sort((a, b) => b[1].length - a[1].length)[0];
};
$('ask').addEventListener('click', () => {
  wake();
  if (!$('paste').hidden) { shut(); draw(); return; }
  only = null; tab = 0; $('paste').hidden = false; $('ex').hidden = true; $('ask').setAttribute('aria-expanded', true);
  $('demo').hidden = !demo(); close(); draw();
  $('paste').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
  $('said').focus({ preventScroll: true });
});
$('extry').addEventListener('click', () => $('ask').click());
$('exl')?.addEventListener('click', ev => {
  const a = ev.target.closest('a[data-go]');
  const p = a && !ev.metaKey && !ev.ctrlKey && D[s].p.find(p => p[9] == a.dataset.go);
  if (!p) return;
  ev.preventDefault();
  lastSel = `#exl [data-go="${CSS.escape(a.dataset.go)}"]`;
  openShop(p, true);
});
$('said').addEventListener('paste', () => setTimeout(stampAll));
$('stampit').addEventListener('click', () => { wake(); stampAll(); });
$('demo').addEventListener('click', () => {
  wake(); const d = demo(); if (!d) return;
  $('said').value = `${P[2]} 맛집과 카페 (${d[0]}의 답, ${day(WEEK)} 주 GenRank.com)\n` + d[1].slice(0, 8).map(x => '- ' + x).join('\n');
  stampAll();
});
$('zout').addEventListener('click', async e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.z) { lastSel = `[data-z="${b.dataset.z}"]`; openShop(Z[b.dataset.z].p, true); if (!e.detail) $('x').focus({ preventScroll: true }); return; }
  if (b.dataset.c) { Z.splice(b.dataset.c, 1); close(); draw(); return; }
  const a = b.dataset.a;
  if (a == 'retry') stampAll();
  if (a == 'rec') $('rec').click();
  if (a == 'card') saveReceiptPng(b);
  if (a == 'again') { Z = null; $('said').value = ''; $('zout').innerHTML = ''; $('sheet').hidden = false; close(); draw(); $('said').focus(); }
  if (a == 'send') await share(b, `${said()}이래. ${hm(T)} ${P[2]} 약속인데 AI가 추천한 데 가 볼까 했거든`, page());
});

/* ============================================================================
 * 5. 다이얼 조작 · 가게 상세 시트 · 알람 · 장소/주소 검색
 * ============================================================================ */
const set = m => { m = Math.max(MIN, Math.min(MAX, Math.round(m))); if (m != T) { dare = null; plan(m); say(''); close(); draw(); keep(); } };
const hide = () => { $('go').hidden = true; sel = null; tick(); };
const tick = () => { const m = Math.max(0, A - now()); if (m == T || run) return; T = m; if (sel) { $('plan').innerHTML = times(sel); dial(); } else draw(); };
setInterval(tick, 5e3);
document.addEventListener('visibilitychange', () => { if (!document.hidden) tick(); });
const close = () => { const o = !$('go').hidden; hide(); if (o && history.state?.go) { leaving = true; history.back(); } };
const wake = () => { try { ac ??= new (window.AudioContext || webkitAudioContext)(); ac.resume(); } catch {} };

let drag = false;
const ang = e => { const b = $('dial').getBoundingClientRect(); return ((Math.atan2(e.clientX - b.left - b.width / 2, -(e.clientY - b.top - b.height / 2)) / (2 * Math.PI) + 1) % 1) * MAX; };
$('dial').addEventListener('pointerdown', e => {
  wake(); drag = true; $('dial').setPointerCapture(e.pointerId);
  const b = $('dial').getBoundingClientRect();
  if (Math.hypot(e.clientX - b.left - b.width / 2, e.clientY - b.top - b.height / 2) > b.width * .39) set(ang(e));
});
$('dial').addEventListener('pointermove', e => { if (!drag) return; const m = ang(e); if (Math.abs(m - T) < MAX / 2) set(m); });
for (const x of ['pointerup', 'pointercancel']) $('dial').addEventListener(x, () => drag = false);
$('dial').addEventListener('keydown', e => { const k = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 10, PageDown: -10 }[e.key]; if (k) { e.preventDefault(); wake(); set(T + k); } });
addEventListener('pageshow', () => tick());
$('at').addEventListener('input', e => {
  const [h, m] = e.target.value.split(':'); if (!m) return;
  const x = until(+h, +m);
  if (x <= 0) return say(`${e.target.value}은 벌써 지났어요. 약속 시간을 다시 넣어 주세요.`);
  wake(); say(''); if (x != T) { dare = null; plan(x); close(); draw(); keep(); }
});
$('at').addEventListener('blur', () => { $('at').value = hm(T); });
const show = i => { tab = i; try { history.replaceState({ ...history.state, tab }, ''); } catch {} close(); draw(); };
$('rec').addEventListener('click', () => {
  wake(); shut(); only = null;
  const V = seen(), p = D[s].p.filter((x, i) => V.has(i) && late(x) <= 0);
  show(tab || (p.length && !p.some(x => x[1]) ? 2 : 1)); keep();
  $('box').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
});
$('newly').addEventListener('click', () => { wake(); shut(); only = null; show(3); $('box').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); });
$('tabs').addEventListener('click', e => { const b = e.target.closest('button'); if (b) show(+b.dataset.i); });

function saveIcs(name, leaveMin) {
  const fmt = d => d.toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
  const st = new Date(Date.now() + Math.max(1, leaveMin) * 6e4), en = new Date(st.getTime() + 3e5);
  const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//ai-jigak//KO', 'BEGIN:VEVENT', `DTSTART:${fmt(st)}`, `DTEND:${fmt(en)}`, `SUMMARY:${name}에서 일어나기 (${D[s].st} 약속)`, `DESCRIPTION:${ro(D[s].st)} 출발할 시각입니다. 출처: GenRank.com`, 'BEGIN:VALARM', 'TRIGGER:PT0M', 'ACTION:DISPLAY', 'DESCRIPTION:지금 일어나세요!', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar;charset=utf-8' })); a.download = 'ai-jigak-alarm.ics'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
const leaveIn = p => Math.max(1, T - Math.ceil(walk(p)) - Math.min(3, Math.max(0, -late(p))));
const there = p => { const e = window.jigakAlarm?.on(p[0], D[s].st) || 0, d = e ? now() + T - Math.floor(e / 6e4) - Math.ceil(walk(p)) : -1; return d >= 0 && d <= 4 ? e : 0; };
const times = p => {
  const e = there(p);
  if (e) { const m = Math.floor(e / 6e4) - now(); return `<h2>${esc(p[0])}, ${m <= 0 ? '이제 일어나세요' : `일어날 때까지 ${m}분`}</h2><ol><li><time>${hm(m)}</time>자리에서 일어나기, 걸어서 ${Math.ceil(walk(p))}분</li><li><time>${hm(T)}</time>${esc(D[s].st)} 약속</li></ol>`; }
  const g = Math.ceil(go(p)), w = Math.ceil(walk(p)), l = late(p);
  return l > 0
    ? `<h2>${esc(p[0])}, ${l}분 지각</h2><p>가는 데 ${g}분, ${me ? '거기서 약속 장소까지' : '오는 데'} ${w}분. ${STAY[p[1]]}분만 있어도 ${T}분 안에 못 와요.</p>`
    : `<h2>${esc(p[0])}, ${l >= -3 ? '아슬하게 다녀와요' : '다녀올 수 있어요'}</h2><ol><li><time>${hm(0)}</time>지금 출발, 걸어서 ${g}분</li><li><time>${hm(leaveIn(p))}</time>자리에서 일어나기 (${-l >= 3 ? '신호 대기 3분 포함' : '신호에 걸리면 늦어요'})</li><li><time>${hm(T)}</time>${esc(D[s].st)} 약속</li></ol>`;
};
function openShop(p, push) {
  $('goin').innerHTML = `<div id="plan">${times(p)}</div>` + more(p, late(p));
  if (push) { save(); const open = history.state?.go; history[open ? 'replaceState' : 'pushState']({ go: p[9] || p[8], tab }, '', hash()); }
  $('go').hidden = false; sel = p; dial();
  scrollTo({ top: $('dial').getBoundingClientRect().top + scrollY - 8 - (window.jigakAlarm?.height() || 0), behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
}
const setOff = () => { try { sessionStorage.setItem(offKey(), JSON.stringify([...off])); } catch {} close(); draw(); };
$('list').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.d) {
    const n = [...$('list').querySelectorAll('.drop')].indexOf(b), k = D[s].p[b.dataset.d][8];
    if (off.delete(k)) { setOff(); if (!e.detail) $('list').querySelector(`.drop[data-d="${b.dataset.d}"]`)?.focus(); return; }
    wake(); rip(); off.add(torn = k); setOff();
    if (!e.detail) { const r = $('list').querySelectorAll('.drop'); (r[Math.min(n, r.length - 1)] || $('pick').querySelector('button')).focus(); }
    return;
  }
  lastSel = `[data-i="${b.dataset.i}"].paper`;
  openShop(D[s].p[b.dataset.i], true);
  if (!e.detail) $('x').focus({ preventScroll: true });
});
$('pick').addEventListener('click', async e => {
  const b = e.target.closest('button'); if (!b) return; const a = b.dataset.a;
  if (a == 'undo') { for (const x of D[s].p) if (inTab(x)) off.delete(x[8]); setOff(); }
  if (a == 'all') { only = null; tab = tab || 1; close(); draw(); keep(); }
  if (a == 'send') {
    const V = seen(), l = D[s].p.filter((p, i) => V.has(i) && inTab(p) && late(p) <= 0 && !off.has(p[8]));
    await share(b, `${hm(T)} ${D[s].st} 약속 전에 다녀올 수 있는 ${l.length == 1 ? l[0][0] : `${tab == 3 ? '새로 뜬 곳' : tab == 2 ? '카페' : '밥집'} ${l.length}곳이야. 하나 골라 줘`}`, page() + '~' + l.map(key).join('.'));
  }
});
$('list').addEventListener('animationend', e => { if (e.animationName == 'fall') e.target.remove(); });
const byState = () => { const g = history.state?.go; return g && [...D[s].p, ...(Z || []).flatMap(z => z.p || [])].find(x => x[9] == g || x[8] == g); };
addEventListener('popstate', () => { leaving = false; const p = byState(); if (p) openShop(p); else { hide(); dial(); } });
const leaveShop = () => { close(); dial(); document.querySelector(lastSel)?.focus({ preventScroll: true }); };
document.addEventListener('keydown', e => { if (e.key != 'Escape') return; $('hits').hidden = true; if (!$('go').hidden) leaveShop(); });

const qUrl = p => { const r = p[10] || D0.at, m = STS.find(x => x[0] == r), g = m ? m[1] : r; return `https://www.genrank.com/ko-kr/q/places-${p[1] ? 'dining' : 'cafes'}--${g}`; };
const more = (p, l) => {
  const o = D[s], la = (o.lat + p[3] / 110950).toFixed(6), ln = (o.lng + p[2] / (111320 * Math.cos(o.lat * Math.PI / 180))).toFixed(6);
  const alm = l > 0 ? (canGo(p) && (Z ? Z.some(z => z.p == p) : p[4] && p[7]) ? '<button id="gosee" class="alm">▶ 가 보기</button>' : '') : l <= 0 ? '<button id="alm" class="alm">일어날 때 알람</button><button id="ics">달력 알람</button>' : '';
  return (p[7] ? `<p class="said"><b>${esc(p[7][0])}의 말 · 출처 GenRank.com</b>“${esc(p[7][1])}”</p>` : p[4] ? '' : '<p class="said">AI가 추천한 곳은 아니에요. 정부 상가정보에 있는 가까운 가게예요.</p>')
    + `<div class="act">${alm}<button id="send" class="pri">보내기</button><a href="https://map.kakao.com/link/to/${encodeURIComponent(p[0].replace(/[,/]/g, ' '))},${la},${ln}" target="_blank" rel="noopener">길 찾기</a>${p[9] ? `<a href="/${p[10] || D0.at}/shop/${encodeURIComponent(p[9])}/">가게 자세히</a>` : ''}${p[4] ? `<a href="https://www.genrank.com/ko-kr/e/${encodeURIComponent(p[8])}" target="_blank" rel="noopener">GenRank 가게 ↗</a><a href="${qUrl(p)}" target="_blank" rel="noopener">GenRank 질문 ↗</a>` : ''}</div>`
    + (l <= 0 ? '<p class="tip">영업시간은 확인하지 않았어요. 가기 전에 봐 주세요. 폰 화면을 끄면 알람이 안 울릴 수 있어요. 끌 거면 달력 알람을 쓰세요.</p>' : '');
};
async function share(b, text, url) {
  try {
    if (navigator.share) await navigator.share({ text, url });
    else { await navigator.clipboard.writeText(text + ' ' + url); b.textContent = '복사했어요'; }
  } catch (x) { if (x.name != 'AbortError') b.textContent = '못 보냈어요'; }
}
$('go').addEventListener('click', async e => {
  if (!sel) return;
  if (e.target.closest('#alm,#ics,a[href*="kakao"]')) visit(sel);
  if (e.target.closest('#gosee')) { const p = sel; halt(); dare = null; tab = 0; only = null; const back = !$('go').hidden && history.state?.go; close(); trip = tripPool().find(x => x.p == p) || trip; draw();
    // 뒤로 가며 예전 자리로 돌아간 다음에 장면으로 옮긴다
    const see = () => setTimeout(() => { if (trip?.p == p && !run) play(); run ? frame() : $('trip').scrollIntoView({ block: 'start' }); }, 60);
    back ? addEventListener('popstate', see, { once: true }) : see(); return; }
  const alm = e.target.closest('#alm'); if (alm) { window.jigakAlarm?.start(sel[0], D[s].st, leaveIn(sel)); alm.textContent = '알람 켜짐'; $('plan').innerHTML = times(sel); dial(); return; }
  const ics = e.target.closest('#ics'); if (ics) { saveIcs(sel[0], leaveIn(sel)); ics.textContent = '달력 저장됨'; return; }
  const b = e.target.closest('#send'); if (!b) return;
  const l = there(sel) ? 0 : late(sel), url = page();
  const text = l > 0 ? `${sel[0]} 갔다 오면 ${l}분 지각이래. 그냥 ${D[s].st}에서 기다릴게` : `${sel[0]} 들렀다가 ${hm(T)}까지 ${ro(D[s].st)} 갈게`;
  await share(b, text, url);
});
$('x').addEventListener('click', leaveShop);

const dist = (m, n) => Math.hypot((m[1] - n[1]) * 111320 * Math.cos(m[0] * Math.PI / 180), (m[0] - n[0]) * 110950);
const kmt = h => h < 1000 ? Math.max(10, Math.round(h / 10) * 10) + 'm' : (h / 1000).toFixed(h < 1e4 ? 1 : 0) + 'km';
const store = () => { try { M ? sessionStorage.setItem('me', JSON.stringify(M)) : sessionStorage.removeItem('me'); sessionStorage.setItem('follow', follow ? P[2] : ''); } catch {} };

async function load(first, typing) {
  const n = ++turn; let warn = ''; hide();
  if (M && dist(M, P) > FAR) { warn = `${M[2]}에서 ${P[2]}까지는 ${kmt(dist(M, P))}라 걸어서 못 가요. ${P[2]}에서 출발하는 걸로 셌어요.`; M = null; }
  store(); if (!typing) $('q').value = M ? M[2] : ''; $('gps').textContent = M ? '지우기' : '지금 위치'; $('pl').value = P[2];
  if (!custom && !M) D[0] = D0, me = null;
  else {
    setBig('길을 재는 중'); $('sub').textContent = '';
    const slow = startSlowTimer(() => n == turn, () => say('지도를 불러오는 중이에요. 연결이 느립니다.'));
    let o;
    try { o = await jigakMap.make(P, M); }
    catch {
      if (n == turn) { setBig('지도를 못 불러왔어요'); say('인터넷을 확인하고 다시 해 주세요.', () => load(first)); }
      return;
    } finally { clearTimeout(slow); }
    if (n != turn) return;
    me = M && Math.hypot(...o.me) > 150 ? o.me : null; if (!me) o.c = [0, 0], o.v = 1300; D[0] = o;
  }
  loadOff(); prev = null; chips(); const redo = !!Z; Z = null;
  only = want ? D[0].p.filter(p => want.includes(key(p))) : null; draw();
  const none = !D[0].p.some(p => p[4]), near = !none ? null : await jigakMap.nearest(P[0], P[1]).catch(() => null);
  if (n != turn) return;
  if (redo) stampAll(false);
  if (!$('paste').hidden) $('demo').hidden = !demo();
  const gone = dare && !tripPool().some(x => dared(x.p)); if (gone) dare = null;
  say(gone ? '친구가 보낸 가게가 이번 주 AI 추천에 없어요. 다른 추천으로 해 보세요.' : passed ? `${passed} 약속은 벌써 지났어요. 약속 시간을 다시 넣어 주세요.` : (warn ? warn + ' ' : '') + (near ? `${short(P[2])} 둘레에는 AI가 추천한 가게가 없어요(가장 가까운 곳이 ${kmt(near[0])}). ${D[0].p.length ? '그래서 가까운 밥집과 카페를 보여 드려요.' : ''}` : follow && M ? `약속 장소도 ${ro(P[2])} 맞췄어요. 다르면 아래에서 바꿔 주세요.` : warn ? '' : me ? `${M[2]}에서 가게에 들렀다 ${P[2]}까지 걷는 시간으로 셌어요.` : ''));
  passed = null;
  if (first) { const p = byState(); if (p) openShop(p); else if (only) $('box').scrollIntoView(); } else keep();
}

function pickMe(m, p = m) { M = m; if (m && !(custom && !follow) && p) P = p.slice(0, 3), custom = true, follow = true; want = null; only = null; load(); }
function pickPlace(m) { P = m; custom = true; follow = false; want = null; only = null; load(); }
const norm = t => t.toLowerCase().replace(/[^0-9a-z가-힣]/g, '');
let cur = 'q';

async function names() {
  if (spots) return true;
  if (navigator.onLine === false) { say('인터넷이 끊겨 장소 목록을 못 불러왔어요.', look); return false; }
  const slow = startSlowTimer(() => !spots, () => say('장소 목록을 불러오는 중이에요. 연결이 느립니다.'));
  try {
    const raw = await fetchJsonWithTimeout('/spots.json');
    spots = raw.map(x => [...x, norm(x[0])]); say(''); return true;
  } catch (err) {
    say(err?.code === 'OFFLINE' ? '인터넷이 끊겨 장소 목록을 못 불러왔어요.' : '장소 목록을 못 불러왔어요. 잠시 뒤 다시 해 주세요.', look);
    return false;
  } finally { clearTimeout(slow); }
}

async function look() {
  const el = $(cur), k = norm(el.value); el.form.append($('hits'));
  if (!k) { $('hits').hidden = true; say(''); return []; }
  if (!await names()) return [];
  const A = (await jigakMap.address(el.value).catch(() => [])).map(x => [...x.slice(0, 3), norm(x[0]), x[3] || '길 가운데', x[4] < 100 ? 0 : 1]).sort((x, y) => x[5] - y[5] || dist(P, [x[1], x[2]]) - dist(P, [y[1], y[2]]));
  const num = /\d/.test(el.value.replace(/\d+(번|가)?(길|가)/g, ''));
  if (k != norm(el.value) || el != $(cur)) return [];
  const o = D[s], own = o.p.map(p => [p[0], o.lat + p[3] / 110950, o.lng + p[2] / (111320 * Math.cos(o.lat * Math.PI / 180)), norm(p[0])]);
  const pool = [...spots, ...own];
  const find = k => pool.map((x, i) => [x[3] == k || x[3] == k + '역' ? 0 : x[3].startsWith(k) ? 1 : x[3].includes(k) ? 2 : 9, i, x]).filter(x => x[0] < 9).sort((a, b) => a[0] - b[0] || (a[0] ? a[1] - b[1] : dist(P, [a[2][1], a[2][2]]) - dist(P, [b[2][1], b[2][2]]))).slice(0, 60).map(x => x[2]).filter((x, i, a) => a.findIndex(y => y[3] == x[3] && dist([y[1], y[2]], [x[1], x[2]]) < 1500) == i).slice(0, 5);
  let f = find(k);
  if (/.{2,}[동구시읍면]$/.test(k) && f[0]?.[3] != k && f[0]?.[3] != k + '역') { const g = find(k.slice(0, -1)); f = [...g.filter(x => x[3] == k.slice(0, -1) + '역'), ...f.length ? f : g].filter((x, i, a) => a.indexOf(x) == i).slice(0, 5); }
  if (!f.length && k.length > 3) f = pool.filter(x => x[3].length < k.length + 4 && [...k].some((_, i) => i > 1 && i < k.length - 1 && x[3].startsWith(k.slice(0, i)) && x[3].endsWith(k.slice(i)))).slice(0, 5);
  f = (num && A.length ? [...A, ...f] : [...f.slice(0, A.length ? 3 : 5), ...A]).slice(0, 6);
  say(f.length ? '' : '못 찾았어요. 가까운 지하철역 이름으로 찾아 보세요.');
  $('hits').innerHTML = f.map(x => { const h = dist(P, [x[1], x[2]]); return `<li><button type="button" data-a="${x[1]}" data-o="${x[2]}"${x[4] ? ' data-h="1"' : ''}><b>${esc(x[0])}</b><span>${x[4] ? esc(x[4]) + ' · ' : ''}${h < 30 ? '지금 약속 장소' : `${esc(short(P[2]))}에서 ${kmt(h)}`}</span></button></li>`; }).join('');
  $('hits').hidden = !f.length; if (f.length && cur == 'q') $('hits').scrollIntoView({ block: 'nearest' }); return f;
}
document.addEventListener('focusin', e => { const f = e.target.closest('#me,#when'); if (f) spot0 = f.id; });
document.addEventListener('click', e => { spot0 = e.target.closest('#gps') ? 'me' : e.target.closest('#fav') ? 'when' : spot0; }, true);
const choose = m => { $('hits').hidden = true; $(cur).blur(); cur != 'q' ? pickPlace(m) : m[3] ? pickHome(m.slice(0, 3)) : pickMe(m); };
for (const i of ['q', 'pl']) {
  const el = $(i);
  el.addEventListener('input', () => { cur = i; if (i == 'q' && M) { M = null; if (follow) follow = false, P = HERE, custom = false; load(0, 1).then(look); return; } look(); });
  el.addEventListener('focus', () => { cur = i; $('hits').hidden = true; el.select(); names(); });
  el.addEventListener('blur', () => { if (i == 'pl') setTimeout(() => { if ($('hits').hidden || document.activeElement != el) $('pl').value = P[2]; }, 250); });
  el.form.addEventListener('submit', async e => { e.preventDefault(); cur = i; if (i == 'q' && M || i == 'pl' && el.value == P[2]) { $('hits').hidden = true; el.blur(); return; } const f = await look(); if (f[0]) choose([f[0][1], f[0][2], f[0][0], !!f[0][4]]); });
}
$('hits').addEventListener('pointerdown', e => e.preventDefault());
$('hits').addEventListener('click', e => { const b = e.target.closest('button'); if (b) choose([+b.dataset.a, +b.dataset.o, b.querySelector('b').textContent, !!b.dataset.h]); });
document.addEventListener('pointerdown', e => { if (!e.target.closest('#me,#when')) $('hits').hidden = true; });
$('gps').addEventListener('click', () => {
  if (M) { if (follow) follow = false, P = HERE, custom = false; return pickMe(null); }
  if (!navigator.geolocation) return say('이 브라우저에서는 위치를 못 써요. 이름으로 찾아 주세요.');
  say('위치를 찾는 중이에요.');
  navigator.geolocation.getCurrentPosition(
    g => pickHome([+g.coords.latitude.toFixed(5), +g.coords.longitude.toFixed(5), '지금 있는 곳']),
    x => say(x.code == 1 ? '위치 권한이 꺼져 있어요. 이름으로 찾아 주세요.' : '위치를 못 찾았어요. 이름으로 찾아 주세요.'),
    { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
  );
});
async function pickHome(m) {
  const by = f => spots.filter(x => Math.abs(x[1] - m[0]) < .04 && f(x)).map(x => [dist(m, [x[1], x[2]]), x]).filter(x => x[0] < FAR).sort((a, b) => a[0] - b[0])[0];
  const st = await names() && (by(x => x[0].endsWith('역')) || by(x => /[읍면동리]$/.test(x[0])) || by(() => 1));
  if (!st) { if (!custom) return say('둘레에 아는 곳이 없어요. 약속 장소를 넣어 주세요.'); return pickMe(m); }
  pickMe(m, [st[1][1], st[1][2], st[1][0]]);
}
try { M = JSON.parse(sessionStorage.getItem('me') || 'null'); follow = custom && sessionStorage.getItem('follow') == P[2]; } catch {}
tab = history.state?.tab || 0;
load(true);
}
