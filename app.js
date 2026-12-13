/* =====================================================================
   제주 하우스 아카이브 — 앱 로직
   데이터: localStorage(오프라인) + 구글 시트(연결 시)
   ===================================================================== */
'use strict';

var APP_VERSION = '1.0.0';
var APP_TAG = 'jeju-house';

/* ------------------------------------------------------------------ 기본 상수 */
var STATUS = {
  interested: { label: '관심', color: '#3182F6', soft: '#E8F0FE', ink: '#1B64DA', emoji: '💙' },
  visit:      { label: '임장예정', color: '#0E9F6E', soft: '#E4F7EF', ink: '#07865C', emoji: '🚗' },
  candidate:  { label: '후보', color: '#E8790C', soft: '#FEF1E3', ink: '#B45B05', emoji: '⭐' },
  hold:       { label: '보류', color: '#8B95A1', soft: '#F2F4F6', ink: '#6B7684', emoji: '⏸️' }
};
var STATUS_ORDER = ['all', 'interested', 'visit', 'candidate', 'hold'];

var SPACES = [
  { key: '외관·지붕', emoji: '🏠' },
  { key: '거실', emoji: '🛋️' },
  { key: '부엌', emoji: '🍳' },
  { key: '욕실', emoji: '🚿' },
  { key: '마당·돌담', emoji: '🌿' },
  { key: '서재·작업실', emoji: '📚' }
];
var CHECK_SPACE = '필수 점검';

var CHECKLIST = [
  { k: 'roof',   task: '지붕 방수 — 슬레이트·이중 지붕재 상태, 누수 흔적', memo: '천장 얼룩·골조 부식 확인' },
  { k: 'insul',  task: '내외단열 — 벽체·바닥·천장 단열재 유무', memo: '겨울 결로와 난방비로 바로 체감' },
  { k: 'septic', task: '정화조 — 용량·설치 연도·허가 서류', memo: '구옥은 오수 처리부터 확인' },
  { k: 'damp',   task: '습기·곰팡이 — 북향 벽, 장판 밑, 창틀', memo: '제주 집의 급소는 겨울 곰팡이' },
  { k: 'drain',  task: '배수 — 마당 경사·집수정·하수 연결', memo: '장마철 물 고임 자리 확인' },
  { k: 'ledger', task: '건축물대장 위반 여부 — 무허가 증축·용도 불일치', memo: '이행강제금·대출·보험에 영향' }
];

var PALETTES = [
  { id: 'wood', name: '화이트 & 우드', desc: '밝고 따뜻한 기본',
    colors: ['#FFFFFF', '#F4EDE4', '#C8A17A', '#8A6A4B', '#0FA97A'], accent: '#0FA97A', soft: '#E6F7F0' },
  { id: 'basalt', name: '현무암 모던', desc: '돌·철·차분한 회색',
    colors: ['#2B2F33', '#5B6167', '#9AA1A8', '#DDE1E5', '#F97316'], accent: '#3C4550', soft: '#EDEFF2' },
  { id: 'tangerine', name: '감귤 & 테라코타', desc: '제주 햇살색',
    colors: ['#FFF6EC', '#F5C08A', '#E2711D', '#B24A16', '#0FA97A'], accent: '#E2711D', soft: '#FFF1E3' }
];

var JEJU_CENTER = [33.38, 126.53];
var JEJU_ZOOM = 10;
var DEFAULT_BOARD = 'default';
var BOARD_NAME = '내 이상형 제주집';

var LS = { data: 'jh.v1.data', url: 'jh.v1.url', meta: 'jh.v1.meta', ui: 'jh.v1.ui', ver: 'jh.v1.ver' };

/* ------------------------------------------------------------------ 시드 데이터 */
var SEED_NEARBY = [
  { id: 'nb-awol', name: '애월읍', region: '제주시 서부', airportMin: 30,
    summary: '바다·오름·카페의 대표 해안 생활권. 하귀에 생활 인프라가 모여 있고 뒤로는 새별오름·금오름이 있다.',
    airportNote: '공항에서 차 25~35분 (평화로)',
    market: '하귀 하나로마트·농협, 읍내 편의점 다수',
    hospital: '하귀리 의원·약국 차 5분, 응급은 제주대병원 약 25분',
    school: '하귀초·애월초·장전초 (읍내 도보권)',
    wind: '강함 · 해안 바람 상시', humidity: '높음 · 여름 습기·소금기',
    fog: '보통 · 겨울 아침 안개', winter: '보통 · 해안이라 덜 춥지만 바람 체감',
    mood: '카페·서핑·산책. 관광객이 많고 물가·임대료가 높은 편.',
    lat: 33.4635, lng: 126.33, radiusKm: 3.2 },
  { id: 'nb-jocheon', name: '조천읍', region: '제주시 동부', airportMin: 25,
    summary: '공항에서 가장 가까운 동쪽 생활권. 함덕 해변과 북촌, 와흘·교래의 숲이 함께 있다.',
    airportNote: '공항에서 차 20~30분 (번영로)',
    market: '함덕·조천 하나로마트, 읍내 상가',
    hospital: '조천읍 의원·보건지소, 응급은 제주시내 20분',
    school: '조천초·함덕초·북촌초 (읍내 도보권)',
    wind: '강함 · 동북 해안 바람', humidity: '높음 · 해안 습기',
    fog: '드묾', winter: '보통 · 바람 때문에 체감 낮음',
    mood: '함덕은 젊은 손님·카페, 안쪽은 조용한 농촌. 제주시 생활권과 겹친다.',
    lat: 33.5368, lng: 126.6357, radiusKm: 3.8 },
  { id: 'nb-gujwa', name: '구좌읍', region: '제주시 동북부', airportMin: 45,
    summary: '김녕·세화·종달의 동북 해안. 비자림과 당근밭, 바람이 센 대신 집값이 아직 낮다.',
    airportNote: '공항에서 차 40~55분 (번영로·일주동로)',
    market: '김녕·세화 하나로마트, 세화 오일장',
    hospital: '세화 의원·보건지소, 응급은 제주시내 40분',
    school: '김녕초·구좌초·세화초',
    wind: '매우 강함 · 연중 강풍', humidity: '보통 · 해안 안개 적음',
    fog: '드묾', winter: '강함 · 바람 체감이 크다',
    mood: '조용한 어촌·밭. 생활 편의는 세화에 모여 있고 차가 필수.',
    lat: 33.54, lng: 126.8, radiusKm: 5.0 },
  { id: 'nb-hallim', name: '한림읍', region: '제주시 서부', airportMin: 40,
    summary: '협재·금릉 해변과 한림항. 서쪽 일몰이 좋고 제주시·서귀포 중간이라 이동이 편하다.',
    airportNote: '공항에서 차 35~45분 (평화로)',
    market: '한림 하나로마트·농협, 읍내 상가',
    hospital: '한림읍 의원 다수, 응급은 제주시내 30분',
    school: '한림초·한림중앙초·수원초',
    wind: '강함 · 서쪽 해안 바람', humidity: '높음 · 해안 습기',
    fog: '보통 · 겨울 아침 안개', winter: '보통 · 바람 체감',
    mood: '수산시장·식당이 살아 있는 읍내. 관광지와 생활권이 섞여 있다.',
    lat: 33.413, lng: 126.265, radiusKm: 4.0 },
  { id: 'nb-hangyeong', name: '한경면', region: '제주시 서남부', airportMin: 50,
    summary: '고산·신창·수월봉의 서남 끝. 바람이 가장 세고 조용하지만 생활 인프라는 가장 멀다.',
    airportNote: '공항에서 차 45~60분 (평화로·1132)',
    market: '고산 하나로마트, 작은 상가',
    hospital: '고산 의원·보건지소, 응급은 제주시내 45분',
    school: '고산초·한경초·저청초',
    wind: '매우 강함 · 제주에서 가장 센 편', humidity: '높음 · 해안 습기',
    fog: '보통', winter: '강함 · 바람과 함께 체감 낮음',
    mood: '풍력발전기와 밭, 조용한 해안. 차 없이는 생활이 어렵다.',
    lat: 33.325, lng: 126.195, radiusKm: 5.3 },
  { id: 'nb-pyoseon', name: '표선면', region: '서귀포시 동부', airportMin: 55,
    summary: '표선해비치와 성읍민속마을. 남쪽 해안의 조용한 생활권으로 서귀포 시내가 가깝다.',
    airportNote: '공항에서 차 50~65분 (번영로)',
    market: '표선 하나로마트·농협, 성읍 상가',
    hospital: '표선 의원·보건지소, 응급은 서귀포의료원 30분',
    school: '표선초·가시초·토산초',
    wind: '보통 · 남동 해안 바람', humidity: '높음 · 여름 습기',
    fog: '잦음 · 남부 특성상 아침 안개', winter: '보통 · 한라산 남쪽이라 덜 춥다',
    mood: '해변과 목장, 관광객은 낮에만 지나간다. 생활은 읍내에 모여 있다.',
    lat: 33.386, lng: 126.83, radiusKm: 3.7 },
  { id: 'nb-namwon', name: '남원읍', region: '서귀포시 동남부', airportMin: 50,
    summary: '위미·하례·태흥의 감귤밭 마을. 겨울이 온화하고 서귀포 시내와 가깝다.',
    airportNote: '공항에서 차 45~60분 (번영로)',
    market: '남원 하나로마트·농협, 위미 상가',
    hospital: '남원 의원·보건지소, 응급은 서귀포의료원 20분',
    school: '남원초·위미초·하례초',
    wind: '보통', humidity: '높음 · 남부 다습',
    fog: '잦음 · 산자락 안개', winter: '약함 · 제주에서 가장 온화한 편',
    mood: '감귤밭·돌담·조용한 길. 서귀포 생활권으로 묶인다.',
    lat: 33.279, lng: 126.715, radiusKm: 4.7 },
  { id: 'nb-andeok', name: '안덕면', region: '서귀포시 서부', airportMin: 45,
    summary: '산방산·사계·화순의 서남부. 관광지가 많고 대정읍 생활권과 붙어 있다.',
    airportNote: '공항에서 차 40~50분 (평화로·1132)',
    market: '화순·대정 하나로마트, 대정 상가 10분',
    hospital: '안덕 의원, 응급은 서귀포의료원 25분',
    school: '안덕초·사계초·창천초',
    wind: '강함 · 해안 바람', humidity: '보통 · 서남부는 덜 습함',
    fog: '드묾', winter: '보통 · 바람 체감',
    mood: '산방산·용머리해안 쪽은 관광지 물가, 안쪽은 조용한 마을.',
    lat: 33.252, lng: 126.336, radiusKm: 4.4 },
  { id: 'nb-seogwipo', name: '서귀포 시내', region: '서귀포시 중심', airportMin: 55,
    summary: '병원·마트·학원이 모인 남쪽 중심. 편의는 최고지만 비가 많고 안개가 잦다.',
    airportNote: '공항에서 차 45~60분, 공항버스 600번',
    market: '이마트·하나로마트·올레시장',
    hospital: '서귀포의료원·의원 다수 (응급 가능)',
    school: '서귀포초·중앙초·동홍초 등',
    wind: '보통', humidity: '높음 · 남부 다우',
    fog: '잦음 · 겨울 안개', winter: '약함 · 가장 따뜻한 편',
    mood: '아파트·상가·시장. 사람과 편의가 있는 대신 도시 느낌.',
    lat: 33.254, lng: 126.56, radiusKm: 4.0 }
];

var SEED_HOUSES = [
  { id: 'ex-jocheon', name: '[예시] 조천읍 구옥 모델', neighborhood: '조천읍', status: 'candidate',
    price: 32000, landArea: 420, floorArea: 78, builtYear: 1978, landType: '대지',
    road: '4m 포장도로 접면', septic: '2010년 교체 (확인 필요)', insulation: '없음',
    links: 'https://new.land.naver.com/',
    pros: '돌담과 감귤나무 2그루, 함덕 해변 차 8분',
    cons: '지붕 슬레이트, 단열 전무, 화장실 1개',
    memo: '[예시] 실제 매물이 아닙니다. 매물을 넣는 방법을 보여 주는 예시 카드예요. 지워도 됩니다.',
    lat: 33.542, lng: 126.642, example: true },
  { id: 'ex-awol', name: '[예시] 애월 바다뷰 리모델링 매물', neighborhood: '애월읍', status: 'interested',
    price: 65000, landArea: 600, floorArea: 120, builtYear: 1995, landType: '대지+도로',
    road: '6m 포장도로 접면', septic: '정상 (2019)', insulation: '부분 (거실만)',
    links: 'https://www.youtube.com/',
    pros: '2층에서 바다 보임, 마당 넓음',
    cons: '외벽 균열, 부엌 노후',
    memo: '[예시] 실제 매물이 아닙니다. 입력 항목을 확인하는 용도예요.',
    lat: 33.465, lng: 126.318, example: true }
];

var SEED_TASKS = [
  { id: 'ex-t1', space: '외관·지붕', task: '지붕 방수·이중 지붕재', cost: 1200, memo: '슬레이트 위에 징크' },
  { id: 'ex-t2', space: '외관·지붕', task: '외벽 균열 보수·재도장', cost: 600, memo: '' },
  { id: 'ex-t3', space: '거실', task: '거실 창 확장 (남향)', cost: 800, memo: '구조 검토 필요' },
  { id: 'ex-t4', space: '부엌', task: '주방 가구 전면 교체', cost: 1500, memo: '' },
  { id: 'ex-t5', space: '욕실', task: '욕실 2곳 방수·타일', cost: 900, memo: '' },
  { id: 'ex-t6', space: '마당·돌담', task: '돌담 보수·마당 포장', cost: 500, memo: '' },
  { id: 'ex-t7', space: '서재·작업실', task: '서재 단열·붙박이 책장', cost: 400, memo: '' }
];

/* ------------------------------------------------------------------ 도우미 */
function $(id) { return document.getElementById(id); }
function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
}
function uid(p) {
  return (p || 'id') + '-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}
function nowISO() { return new Date().toISOString(); }
function num(v) { var n = Number(v); return isFinite(n) ? n : 0; }
function clamp(n, a, b) { return Math.max(a, Math.min(b, n)); }
function debounce(fn, ms) {
  var t = null;
  return function () {
    var args = arguments, self = this;
    clearTimeout(t);
    t = setTimeout(function () { fn.apply(self, args); }, ms);
  };
}
function money(v) {
  var n = Math.round(num(v));
  if (!n) return '—';
  if (n >= 10000) {
    var eok = Math.floor(n / 10000), rest = n % 10000;
    return eok + '억' + (rest ? ' ' + rest.toLocaleString('ko-KR') : '');
  }
  return n.toLocaleString('ko-KR');
}
function moneyUnit(v) { return num(v) ? money(v) + '만원' : '—'; }
function shortMoney(v) {
  var n = num(v);
  if (!n) return '위치 없음';
  if (n >= 10000) return (Math.round(n / 1000) / 10) + '억';
  return n.toLocaleString('ko-KR') + '만';
}
function pyeong(m2) { var n = num(m2); return n ? Math.round(n / 3.3058) : 0; }
function starsHtml(r) {
  var n = Math.round(num(r));
  var out = '';
  for (var i = 1; i <= 5; i++) out += (i <= n ? '<b>★</b>' : '★');
  return '<span class="stars" aria-label="별점 ' + n + '점">' + out + '</span>';
}
function starBtnsHtml(r) {
  var n = Math.round(num(r)), out = '';
  for (var i = 1; i <= 5; i++) out += '<button type="button" class="' + (i <= n ? 'on' : '') + '" data-rate="' + i + '" aria-label="' + i + '점">★</button>';
  return out;
}
function toast(msg, isErr) {
  var t = $('toast');
  t.textContent = msg;
  t.className = 'toast show' + (isErr ? ' err' : '');
  clearTimeout(toast._t);
  toast._t = setTimeout(function () { t.className = 'toast'; }, 2400);
}
function isUrl(u) { return /^https?:\/\/\S+$/i.test(String(u || '').trim()); }
function shortChip(v, n) {
  var s = String(v == null ? '' : v).replace(/\s*\([^)]*\)\s*/g, ' ').replace(/\s+/g, ' ').trim();
  return s.length > n ? s.slice(0, n) + '…' : s;
}
function hostLabel(url) {
  try {
    var h = new URL(url).hostname.replace(/^www\./, '');
    if (/naver/.test(h)) return '네이버';
    if (/youtube|youtu\.be/.test(h)) return '유튜브';
    if (/dabang/.test(h)) return '당근부동산';
    if (/zigbang/.test(h)) return '직방';
    if (/instagram/.test(h)) return '인스타그램';
    return h;
  } catch (e) { return '링크'; }
}

/* ------------------------------------------------------------------ 상태 */
var S = {
  neighborhoods: [],
  houses: [],
  remodels: [],
  url: '',
  sync: 'local',      /* local | on | syncing | error */
  filter: 'all',
  board: DEFAULT_BOARD,
  palette: {},        /* board -> palette id */
  budgetHouse: {},    /* board -> house id ('' = none) */
  selNb: '',
  selHouse: '',
  seeded: false,
  lastSync: '',
  view: 'nearby'
};
var ui = { ready: false };

function loadLocal() {
  try {
    var raw = localStorage.getItem(LS.data);
    var meta = localStorage.getItem(LS.meta);
    var u = localStorage.getItem(LS.ui);
    if (u) {
      var p = JSON.parse(u) || {};
      S.filter = p.filter || 'all';
      S.board = p.board || DEFAULT_BOARD;
      S.palette = p.palette || {};
      S.budgetHouse = p.budgetHouse || {};
      S.view = p.view || 'nearby';
    }
    if (meta) {
      var m = JSON.parse(meta) || {};
      S.seeded = !!m.seeded;
      S.lastSync = m.lastSync || '';
    }
    try { S.url = localStorage.getItem(LS.url) || ''; } catch (e) { S.url = ''; }
    if (raw) {
      var d = JSON.parse(raw) || {};
      S.neighborhoods = Array.isArray(d.neighborhoods) ? d.neighborhoods : [];
      S.houses = Array.isArray(d.houses) ? d.houses : [];
      S.remodels = Array.isArray(d.remodels) ? d.remodels : [];
    }
  } catch (e) { }
  if (!S.seeded && !S.neighborhoods.length && !S.houses.length && !S.remodels.length) seedAll();
  else ensureBoard(S.board);
}

function seedAll() {
  var t = nowISO();
  S.neighborhoods = SEED_NEARBY.map(function (n) {
    var o = JSON.parse(JSON.stringify(n));
    o.rating = 0; o.memo = ''; o.custom = false; o.deleted = false;
    o.updatedAt = t; o.createdAt = t;
    return o;
  });
  S.houses = SEED_HOUSES.map(function (h) {
    var o = JSON.parse(JSON.stringify(h));
    o.createdAt = t; o.updatedAt = t; o.deleted = false;
    return o;
  });
  S.remodels = SEED_TASKS.map(function (x) {
    var o = JSON.parse(JSON.stringify(x));
    o.board = DEFAULT_BOARD; o.done = false; o.deleted = false; o.updatedAt = t;
    return o;
  }).concat(checkSeed(DEFAULT_BOARD, t));
  S.seeded = true;
  saveLocal();
}

function checkSeed(board, t) {
  return CHECKLIST.map(function (c) {
    return {
      id: 'chk-' + board + '-' + c.k, board: board, space: CHECK_SPACE, task: c.task,
      memo: c.memo, cost: 0, done: false, deleted: false, updatedAt: t || nowISO()
    };
  });
}

function saveLocal() {
  try {
    localStorage.setItem(LS.data, JSON.stringify({
      neighborhoods: S.neighborhoods, houses: S.houses, remodels: S.remodels
    }));
    localStorage.setItem(LS.meta, JSON.stringify({ seeded: S.seeded, lastSync: S.lastSync, version: APP_VERSION }));
    localStorage.setItem(LS.ui, JSON.stringify({
      filter: S.filter, board: S.board, palette: S.palette, budgetHouse: S.budgetHouse, view: S.view
    }));
    localStorage.setItem(LS.ver, APP_VERSION);
  } catch (e) { }
}

function saveUi() {
  try {
    localStorage.setItem(LS.ui, JSON.stringify({
      filter: S.filter, board: S.board, palette: S.palette, budgetHouse: S.budgetHouse, view: S.view
    }));
  } catch (e) { }
}

/* ------------------------------------------------------------------ 구글 시트 연결 */
var PATTERN = /^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec/;

function normalizeUrl(raw) {
  var v = String(raw || '').trim();
  if (!v) return '';
  v = v.replace(/^#/, '').replace(/^s=/, '').trim();
  try { v = decodeURIComponent(v); } catch (e) { }
  return PATTERN.test(v) ? v : '';
}
function readHash() {
  var m = (location.hash || '').match(/(?:^#|&)s=([^&]+)/);
  return m ? normalizeUrl(m[1]) : '';
}
function setUrl(raw, quiet) {
  var v = normalizeUrl(raw);
  if (!v) return false;
  S.url = v;
  try { localStorage.setItem(LS.url, v); } catch (e) { }
  if (!quiet) toast('연결 주소를 저장했어요');
  return true;
}

function apiSend(params, method) {
  if (!S.url) return Promise.reject(new Error('no-url'));
  var ctrl = new AbortController();
  var timer = setTimeout(function () { ctrl.abort(); }, 15000);
  var run = function (m) {
    var opt = { redirect: 'follow', signal: ctrl.signal, cache: 'no-store' };
    var target = S.url;
    if (m === 'POST') {
      opt.method = 'POST';
      opt.headers = { 'Content-Type': 'text/plain;charset=utf-8' };
      opt.body = JSON.stringify(params);
    } else {
      target += '?' + new URLSearchParams({ action: params.action || '', payload: JSON.stringify(params) }).toString();
    }
    return fetch(target, opt).then(function (res) { return res.text(); }).then(function (txt) {
      var data;
      try { data = JSON.parse(txt); } catch (e) { throw new Error('bad-response'); }
      if (!data || data.ok !== true) throw new Error((data && data.error) || 'server-error');
      return data;
    });
  };
  return run(method || 'POST').catch(function (e) {
    if ((method || 'POST') === 'POST') return run('GET');
    throw e;
  }).finally(function () { clearTimeout(timer); });
}

function setSync(state, msg) {
  S.sync = state;
  var dot = $('syncDot'), lbl = $('syncLbl');
  dot.className = 'dot' + (state === 'on' ? ' on' : (state === 'local' ? ' off' : ''));
  lbl.textContent = msg || (state === 'on' ? '시트 연결됨' : (state === 'syncing' ? '동기화 중' : (state === 'error' ? '연결 확인' : '기기 저장')));
  if (state === 'on') { $('brandSub').textContent = '구글 시트와 함께 저장 중'; }
  else if (state === 'local') { $('brandSub').textContent = '동네 · 매물 · 리모델링을 한곳에'; }
  else if (state === 'error') { $('brandSub').textContent = '시트 연결을 확인해 주세요'; }
  var st = $('syncState');
  if (st) {
    if (state === 'on') {
      st.className = 'note';
      st.textContent = '연결됨 · ' + (S.lastSync ? '마지막 동기화 ' + fmtTime(S.lastSync) : '곧 동기화됩니다');
    } else if (state === 'error') {
      st.className = 'note warn';
      st.textContent = '연결에 실패했습니다 · 주소와 배포 권한(모든 사용자)을 확인해 주세요';
    } else if (state === 'syncing') {
      st.className = 'note';
      st.textContent = '동기화 중…';
    } else {
      st.className = 'note warn';
      st.textContent = '아직 연결되지 않았습니다 · 이 기기에만 저장 중';
    }
  }
}
function fmtTime(iso) {
  try {
    var d = new Date(iso);
    var p = function (n) { return ('0' + n).slice(-2); };
    return (d.getMonth() + 1) + '/' + d.getDate() + ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
  } catch (e) { return ''; }
}

function mergeById(local, remote) {
  var map = new Map();
  (local || []).forEach(function (x) { if (x && x.id) map.set(x.id, x); });
  (remote || []).forEach(function (r) {
    if (!r || !r.id) return;
    var l = map.get(r.id);
    if (!l || String(r.updatedAt || '') > String(l.updatedAt || '')) map.set(r.id, r);
  });
  return Array.from(map.values());
}

function idMap(arr) {
  var m = new Map();
  (arr || []).forEach(function (x) { if (x && x.id) m.set(x.id, x); });
  return m;
}
function isDirty(local, remote) {
  var rm = idMap(remote);
  return (local || []).some(function (l) {
    var r = rm.get(l.id);
    return !r || String(l.updatedAt || '') > String(r.updatedAt || '');
  });
}

var schedulePush = debounce(function () { pushAll(false); }, 1100);

function pushAll(explicit) {
  if (!S.url) return Promise.resolve(false);
  setSync('syncing', '동기화 중');
  var payload = {
    action: 'save',
    app: APP_TAG,
    version: APP_VERSION,
    neighborhoods: S.neighborhoods,
    houses: S.houses,
    remodels: S.remodels
  };
  return apiSend(payload, 'POST').then(function (d) {
    S.lastSync = d.savedAt || nowISO();
    try { localStorage.setItem(LS.meta, JSON.stringify({ seeded: S.seeded, lastSync: S.lastSync, version: APP_VERSION })); } catch (e) { }
    setSync('on', '시트 연결됨');
    if (explicit) toast('시트에 저장했어요');
    return true;
  }).catch(function (e) {
    setSync('error', '연결 확인');
    if (explicit) toast('시트에 저장하지 못했어요 · 기기에는 저장됨', true);
    return false;
  });
}

function pullAll(quiet) {
  if (!S.url) { setSync('local'); return Promise.resolve(false); }
  setSync('syncing', '불러오는 중');
  return apiSend({ action: 'load' }, 'GET').then(function (d) {
    var before = S.neighborhoods.length + S.houses.length + S.remodels.length;
    var dirty = isDirty(S.neighborhoods, d.neighborhoods || []) ||
                isDirty(S.houses, d.houses || []) ||
                isDirty(S.remodels, d.remodels || []);
    S.neighborhoods = mergeById(S.neighborhoods, d.neighborhoods || []);
    S.houses = mergeById(S.houses, d.houses || []);
    S.remodels = mergeById(S.remodels, d.remodels || []);
    S.lastSync = d.savedAt || nowISO();
    ensureBoard(S.board);
    saveLocal();
    renderAll();
    setSync('on', '시트 연결됨');
    var remoteEmpty = !(d.neighborhoods || []).length && !(d.houses || []).length && !(d.remodels || []).length;
    if (dirty || (remoteEmpty && before > 0)) {
      pushAll(false);
    } else if (!quiet) {
      toast('시트에서 불러왔어요');
    }
    return true;
  }).catch(function () {
    setSync('error', '연결 확인');
    if (!quiet) toast('불러오지 못했어요 · 기기 저장본을 씁니다', true);
    return false;
  });
}

/* ------------------------------------------------------------------ 지도 */
var maps = { near: null, houses: null };
var layerPref = { near: 'street', houses: 'street' };

function addBase(map, kind) {
  var layer;
  if (kind === 'sat') {
    layer = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
      maxZoom: 19, attribution: 'Esri · Maxar · Earthstar Geographics'
    });
    map.getContainer().classList.add('esri-tiles');
  } else {
    layer = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19, attribution: '© OpenStreetMap'
    });
    map.getContainer().classList.remove('esri-tiles');
  }
  return layer;
}

function makeMap(elId, kind) {
  var map = L.map(elId, { zoomControl: false, attributionControl: true, worldCopyJump: false })
    .setView(JEJU_CENTER, JEJU_ZOOM);
  var base = addBase(map, 'street');
  base.on('tileerror', function () {
    map._tileErr = (map._tileErr || 0) + 1;
    if (map._tileErr === 6 && layerPref[kind] !== 'sat') {
      switchBase(map, kind, 'esri');
      toast('기본 지도가 느려 대체 지도로 바꿨어요');
    }
  });
  base.addTo(map);
  map._base = base;
  map._baseKind = 'street';
  map._kind = kind;
  return map;
}

function switchBase(map, kind, style) {
  if (map._base) map.removeLayer(map._base);
  if (style === 'esri') {
    map._base = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}', {
      maxZoom: 19, attribution: 'Esri · HERE · OpenStreetMap'
    });
    map.getContainer().classList.add('esri-tiles');
    map._baseKind = 'esri';
  } else if (style === 'sat') {
    map._base = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
      maxZoom: 19, attribution: 'Esri · Maxar'
    });
    map.getContainer().classList.add('esri-tiles');
    map._baseKind = 'sat';
  } else {
    map._base = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19, attribution: '© OpenStreetMap'
    });
    map.getContainer().classList.remove('esri-tiles');
    map._baseKind = 'street';
  }
  map._base.addTo(map);
  if (map._base.bringToBack) map._base.bringToBack();
  map._tileErr = 0;
  var kindKey = map._kind;
  if (kindKey) layerPref[kindKey] = style === 'sat' ? 'sat' : 'street';
  syncSatBtn(map._kind);
}

function toggleSat(map, kind) {
  if (!map) return;
  var goSat = map._baseKind !== 'sat';
  switchBase(map, kind, goSat ? 'sat' : 'street');
}

function syncSatBtn(kind) {
  var btn = $(kind === 'near' ? 'nbSat' : 'hSat');
  if (!btn) return;
  var on = maps[kind] && maps[kind]._baseKind === 'sat';
  btn.setAttribute('aria-pressed', on ? 'true' : 'false');
}

function ensureMap(kind) {
  if (maps[kind]) { setTimeout(function () { maps[kind].invalidateSize(); }, 30); return maps[kind]; }
  var map = makeMap(kind === 'near' ? 'mapNearby' : 'mapHouses', kind);
  maps[kind] = map;
  map._layer = L.layerGroup().addTo(map);
  if (kind === 'near') {
    map.on('click', function () { });
    renderNearbyMap();
  } else {
    renderHouseMap();
  }
  setTimeout(function () { map.invalidateSize(); }, 60);
  return map;
}

/* 동네 지도 */
function renderNearbyMap() {
  var map = maps.near;
  if (!map) return;
  map._layer.clearLayers();
  var list = S.neighborhoods.filter(function (n) { return !n.deleted; });
  list.forEach(function (n) {
    if (!hasPoint(n)) return;
    var sel = n.id === S.selNb;
    var icon = L.divIcon({
      className: 'nb-bubble' + (sel ? ' sel' : ''),
      html: '<span>' + esc(n.name) + '</span>',
      iconSize: [0, 0], iconAnchor: [0, 0]
    });
    var m = L.marker([num(n.lat), num(n.lng)], { icon: icon, keyboard: false, title: n.name });
    m.on('click', function () { selectNeighborhood(n.id, true); });
    map._layer.addLayer(m);
  });
  var sel = getNb(S.selNb);
  if (sel && hasPoint(sel)) {
    var r = clamp(num(sel.radiusKm) || 3, 0.5, 20) * 1000;
    map._layer.addLayer(L.circle([num(sel.lat), num(sel.lng)], {
      radius: r, color: '#0FA97A', weight: 2, opacity: .9, fillColor: '#0FA97A', fillOpacity: .12, dashArray: '5 5'
    }));
  }
}

function hasPoint(o) { return !!o && isFinite(num(o.lat)) && isFinite(num(o.lng)) && (num(o.lat) !== 0 || num(o.lng) !== 0); }

/* 매물 지도 */
function renderHouseMap() {
  var map = maps.houses;
  if (!map) return;
  map._layer.clearLayers();
  var list = visibleHouses();
  list.forEach(function (h) {
    if (!hasPoint(h)) return;
    var c = (STATUS[h.status] || STATUS.interested);
    var sel = h.id === S.selHouse;
    var icon = L.divIcon({
      className: 'pin-wrap',
      html: '<span class="pin' + (sel ? ' sel' : '') + '" style="--pc:' + c.color + '">' + esc(shortMoney(h.price)) + '</span>',
      iconSize: [0, 0], iconAnchor: [0, 0]
    });
    var m = L.marker([num(h.lat), num(h.lng)], { icon: icon, keyboard: false, title: h.name });
    m.on('click', function () { openHouseDetail(h.id); });
    map._layer.addLayer(m);
  });
  if (!map._fitted && list.length) {
    var pts = list.filter(hasPoint).map(function (h) { return [num(h.lat), num(h.lng)]; });
    if (pts.length > 1) { map.fitBounds(pts, { padding: [40, 40], maxZoom: 12 }); }
    else if (pts.length === 1) { map.setView(pts[0], 13); }
    map._fitted = true;
  }
}

/* 위치 찍기 지도 (시트 안) */
var pickers = {};
function openPicker(elId, kind, lat, lng, onPick) {
  closePicker(elId);
  var start = (isFinite(lat) && isFinite(lng) && (lat || lng)) ? [lat, lng] : JEJU_CENTER;
  var map = L.map(elId, { zoomControl: true, attributionControl: false }).setView(start, (lat || lng) ? 14 : JEJU_ZOOM);
  var base = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19 });
  var baseErr = 0;
  base.on('tileerror', function () {
    baseErr++;
    if (baseErr === 4) {
      map.removeLayer(base);
      L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}', { maxZoom: 19 }).addTo(map);
    }
  });
  base.addTo(map);
  var marker = null;
  if (lat || lng) marker = L.circleMarker([lat, lng], { radius: 9, color: '#fff', weight: 3, fillColor: '#0FA97A', fillOpacity: 1 }).addTo(map);
  map.on('click', function (e) {
    var la = e.latlng.lat, ln = e.latlng.lng;
    if (!marker) {
      marker = L.circleMarker([la, ln], { radius: 9, color: '#fff', weight: 3, fillColor: '#0FA97A', fillOpacity: 1 }).addTo(map);
    } else {
      marker.setLatLng([la, ln]);
    }
    onPick(la, ln);
  });
  pickers[elId] = map;
  setTimeout(function () { map.invalidateSize(); }, 120);
  return map;
}
function closePicker(elId) {
  if (pickers[elId]) {
    try { pickers[elId].remove(); } catch (e) { }
    delete pickers[elId];
  }
}

/* ------------------------------------------------------------------ 조회 도우미 */
function getNb(id) {
  for (var i = 0; i < S.neighborhoods.length; i++) if (S.neighborhoods[i].id === id) return S.neighborhoods[i];
  return null;
}
function getHouse(id) {
  for (var i = 0; i < S.houses.length; i++) if (S.houses[i].id === id) return S.houses[i];
  return null;
}
function liveHouses() { return S.houses.filter(function (h) { return !h.deleted; }); }
function liveNbs() { return S.neighborhoods.filter(function (n) { return !n.deleted; }); }
function visibleHouses() {
  var list = liveHouses();
  if (S.filter !== 'all') list = list.filter(function (h) { return h.status === S.filter; });
  return list.slice().sort(function (a, b) {
    var ai = STATUS_ORDER.indexOf(a.status), bi = STATUS_ORDER.indexOf(b.status);
    if (ai !== bi) return ai - bi;
    return num(b.price) - num(a.price);
  });
}
function boardTasks(board) {
  return S.remodels.filter(function (r) { return !r.deleted && r.board === board; });
}
function boardName(id) {
  if (!id || id === DEFAULT_BOARD) return BOARD_NAME;
  var h = getHouse(id);
  return h ? h.name : BOARD_NAME;
}

function ensureBoard(board) {
  if (!board) return;
  var rows = S.remodels.filter(function (r) { return r.board === board; });
  if (rows.length) return;
  if (board === DEFAULT_BOARD) {
    var t = nowISO();
    SEED_TASKS.forEach(function (x) {
      var o = JSON.parse(JSON.stringify(x));
      o.id = uid('t'); o.board = DEFAULT_BOARD; o.done = false; o.deleted = false; o.updatedAt = t;
      S.remodels.push(o);
    });
    S.remodels = S.remodels.concat(checkSeed(DEFAULT_BOARD, t));
    saveLocal(); schedulePush();
  } else {
    var t2 = nowISO();
    S.remodels = S.remodels.concat(checkSeed(board, t2));
    saveLocal(); schedulePush();
  }
}

/* ------------------------------------------------------------------ 탭 */
function selectTab(name, keepScroll) {
  S.view = name;
  saveUi();
  document.querySelectorAll('.tab').forEach(function (b) {
    b.setAttribute('aria-selected', b.dataset.tab === name ? 'true' : 'false');
  });
  document.querySelectorAll('.tab-panel').forEach(function (p) {
    p.classList.toggle('active', p.id === 'panel-' + name);
  });
  if (name === 'nearby') { ensureMap('near'); renderNearbyList(); renderNearbyMap(); }
  if (name === 'houses') { ensureMap('houses'); renderHouseList(); renderHouseMap(); }
  if (name === 'remodel') { renderRemodel(); }
  if (!keepScroll) window.scrollTo({ top: 0, behavior: 'smooth' });
  updateFab();
}
function updateFab() {
  var f = $('fabAdd');
  if (S.view === 'nearby') f.textContent = '+ 동네 추가';
  else if (S.view === 'houses') f.textContent = '+ 매물 추가';
  else f.textContent = '+ 공사 항목';
}

/* ------------------------------------------------------------------ 동네 목록 */
function renderNearbyList() {
  var list = liveNbs();
  $('nbCount').textContent = list.length;
  var box = $('nbList');
  if (!list.length) {
    box.innerHTML = '<div class="empty"><b>아직 동네가 없어요</b>내가 본 동네를 추가해 보세요.</div>';
    return;
  }
  box.innerHTML = list.map(function (n) {
    var tags = '';
    if (n.airportMin) tags += '<span class="tag em">✈️ 공항 ' + esc(n.airportMin) + '분</span>';
    if (n.wind) tags += '<span class="tag">💨 ' + esc(n.wind.split('·')[0].trim()) + '</span>';
    if (n.winter) tags += '<span class="tag">❄️ ' + esc(n.winter.split('·')[0].trim()) + '</span>';
    if (n.custom) tags += '<span class="tag ta">내가 추가</span>';
    var memo = n.memo ? esc(n.memo) : (n.mood ? esc(n.mood) : '');
    return '<button class="nb-card' + (n.id === S.selNb ? ' sel' : '') + '" data-nb="' + esc(n.id) + '">' +
      '<div class="nb-top"><div class="nb-ava">' + esc(n.name.slice(0, 1)) + '</div>' +
      '<div style="flex:1;min-width:0"><h3>' + esc(n.name) + (n.region ? '<span class="reg">' + esc(n.region) + '</span>' : '') + '</h3>' +
      '<div class="nb-sub">' + esc(n.airportNote || (n.airportMin ? '공항 차 ' + n.airportMin + '분' : '위치 정보 없음')) + '</div></div></div>' +
      (n.summary ? '<p class="nb-sum">' + esc(n.summary) + '</p>' : '') +
      '<div class="nb-metas">' + tags + '</div>' +
      '<div class="nb-foot">' + starsHtml(n.rating) +
      '<span class="memo">' + memo + '</span></div>' +
      '</button>';
  }).join('');
  box.querySelectorAll('[data-nb]').forEach(function (el) {
    el.addEventListener('click', function () { selectNeighborhood(el.dataset.nb, true); });
  });
}

function selectNeighborhood(id, openDetail) {
  S.selNb = id;
  renderNearbyList();
  renderNearbyMap();
  var n = getNb(id);
  if (!n) return;
  if (maps.near && hasPoint(n)) {
    var r = clamp(num(n.radiusKm) || 3, 0.5, 20) * 1000;
    maps.near.fitBounds(L.latLng(n.lat, n.lng).toBounds(r * 2), { padding: [26, 26], maxZoom: 13 });
  }
  if (openDetail) openNeighborhoodDetail(id);
}

/* ------------------------------------------------------------------ 동네 상세 */
var nbDetailId = '';
function openNeighborhoodDetail(id) {
  var n = getNb(id);
  if (!n) return;
  nbDetailId = id;
  $('sheetNbTitle').textContent = n.name;
  var g = function (k, label, wide) {
    if (!n[k]) return '';
    return '<div class="d-box' + (wide ? ' wide' : '') + '"><div class="k">' + label + '</div><div class="v">' + esc(n[k]) + '</div></div>';
  };
  var html = '<div class="d-hero"><div class="ava">' + esc(n.name.slice(0, 1)) + '</div><div>' +
    '<h3>' + esc(n.name) + '</h3><p>' + esc(n.region || '내가 추가한 동네') + (n.custom ? ' · 직접 추가' : '') + '</p></div></div>' +
    (n.summary ? '<div class="d-sum">' + esc(n.summary) + '</div>' : '') +
    '<div class="d-grid">' +
    g('airportNote', '✈️ 공항', true) +
    g('market', '🛒 마트') + g('hospital', '🏥 병원') +
    g('school', '🎒 초등 학군', true) +
    g('wind', '💨 바람') + g('humidity', '💧 습기') +
    g('fog', '🌫️ 안개') + g('winter', '❄️ 겨울 체감') +
    g('mood', '🌿 분위기', true) +
    '</div>' +
    (n.example ? '<div class="note warn" style="margin-top:10px">예시 데이터예요.</div>' : '') +
    '<div class="rate"><span class="lbl">내 별점</span><div class="rate-stars" id="nbStars">' + starBtnsHtml(n.rating) + '</div></div>' +
    '<div class="field"><label for="nbMemo">내 메모</label><textarea id="nbMemo" placeholder="임장에서 본 것, 중개사 연락, 살아 보면 어떨지">' + esc(n.memo || '') + '</textarea></div>' +
    '<div class="field" style="display:flex;gap:8px">' +
    '<button class="btn-line" id="nbHouseFilter" style="flex:1;height:44px">이 동네 매물 보기</button>' +
    '<a class="btn-line" target="_blank" rel="noopener" href="https://map.kakao.com/link/map/' + encodeURIComponent(n.name) + ',' + num(n.lat) + ',' + num(n.lng) + '" style="flex:1;height:44px">지도에서 열기</a>' +
    '</div>';
  $('nbDetail').innerHTML = html;
  bindStars();
  function bindStars() {
    $('nbStars').querySelectorAll('[data-rate]').forEach(function (b) {
      b.addEventListener('click', function () {
        var v = Number(b.dataset.rate);
        var cur = num(n.rating);
        n.rating = (cur === v) ? 0 : v;
        n.updatedAt = nowISO();
        saveLocal(); schedulePush();
        $('nbStars').innerHTML = starBtnsHtml(n.rating);
        bindStars();
        renderNearbyList();
        toast(n.rating ? '별점 ' + n.rating + '점으로 저장' : '별점을 지웠어요');
      });
    });
  }
  $('nbHouseFilter').addEventListener('click', function () {
    closeSheet($('sheetNb'));
    S.filter = 'all';
    S.houseNbFilter = n.name;
    selectTab('houses');
    toast(n.name + ' 매물만 표시');
  });
  $('nbSaveBtn').onclick = function () {
    n.memo = $('nbMemo').value.trim();
    n.updatedAt = nowISO();
    saveLocal(); schedulePush();
    renderNearbyList();
    toast('저장했어요');
    closeSheet($('sheetNb'));
  };
  $('nbEditBtn').onclick = function () {
    closeSheet($('sheetNb'));
    openNbEditor(n.id);
  };
  $('nbEditBtn').style.display = '';
  openSheet($('sheetNb'));
}

/* ------------------------------------------------------------------ 동네 추가/수정 */
var nbEditId = '';
var nbPick = { lat: 0, lng: 0 };
function openNbEditor(id) {
  nbEditId = id || '';
  var n = id ? getNb(id) : null;
  $('sheetNbEditTitle').textContent = n ? '동네 수정' : '동네 추가';
  $('nName').value = n ? n.name : '';
  $('nRegion').value = n ? (n.region || '') : '';
  $('nAirMin').value = n ? (n.airportMin || '') : '';
  $('nSummary').value = n ? (n.summary || '') : '';
  $('nAirNote').value = n ? (n.airportNote || '') : '';
  $('nMarket').value = n ? (n.market || '') : '';
  $('nHospital').value = n ? (n.hospital || '') : '';
  $('nSchool').value = n ? (n.school || '') : '';
  $('nWind').value = n ? (n.wind || '') : '';
  $('nHumid').value = n ? (n.humidity || '') : '';
  $('nFog').value = n ? (n.fog || '') : '';
  $('nWinter').value = n ? (n.winter || '') : '';
  $('nMood').value = n ? (n.mood || '') : '';
  $('nRadius').value = n ? (n.radiusKm || '') : '3';
  nbPick.lat = n ? num(n.lat) : 0;
  nbPick.lng = n ? num(n.lng) : 0;
  $('nCoord').textContent = (nbPick.lat || nbPick.lng) ? coordText(nbPick.lat, nbPick.lng) : '지도를 눌러 위치를 찍으세요';
  openSheet($('sheetNbEdit'));
  setTimeout(function () {
    openPicker('pickMapNb', 'nb', nbPick.lat, nbPick.lng, function (la, ln) {
      nbPick.lat = la; nbPick.lng = ln;
      $('nCoord').textContent = coordText(la, ln);
    });
  }, 220);
}
function coordText(la, ln) {
  return '위도 ' + num(la).toFixed(5) + ' · 경도 ' + num(ln).toFixed(5);
}
function closeNbEditor() {
  closePicker('pickMapNb');
  closeSheet($('sheetNbEdit'));
}

function saveNbEditor() {
  var name = $('nName').value.trim();
  if (!name) { toast('동네 이름을 넣어 주세요', true); return; }
  if (!nbPick.lat && !nbPick.lng) { toast('지도를 눌러 위치를 찍어 주세요', true); return; }
  var t = nowISO();
  var n = nbEditId ? getNb(nbEditId) : null;
  if (!n) {
    n = { id: uid('nb'), custom: true, rating: 0, memo: '', deleted: false, createdAt: t };
    S.neighborhoods.push(n);
  }
  n.name = name;
  n.region = $('nRegion').value.trim();
  n.airportMin = $('nAirMin').value ? num($('nAirMin').value) : '';
  n.summary = $('nSummary').value.trim();
  n.airportNote = $('nAirNote').value.trim();
  n.market = $('nMarket').value.trim();
  n.hospital = $('nHospital').value.trim();
  n.school = $('nSchool').value.trim();
  n.wind = $('nWind').value.trim();
  n.humidity = $('nHumid').value.trim();
  n.fog = $('nFog').value.trim();
  n.winter = $('nWinter').value.trim();
  n.mood = $('nMood').value.trim();
  n.lat = Number(nbPick.lat.toFixed(6));
  n.lng = Number(nbPick.lng.toFixed(6));
  n.radiusKm = $('nRadius').value ? num($('nRadius').value) : 3;
  n.updatedAt = t;
  saveLocal(); schedulePush();
  closeNbEditor();
  S.selNb = n.id;
  renderNearbyList(); renderNearbyMap();
  if (maps.near) maps.near.setView([n.lat, n.lng], 13);
  toast(nbEditId ? '동네를 수정했어요' : '동네를 추가했어요');
}

/* ------------------------------------------------------------------ 매물 목록 */
function renderHouseFilters() {
  var box = $('houseFilters');
  var all = liveHouses();
  var counts = { all: all.length };
  STATUS_ORDER.slice(1).forEach(function (k) {
    counts[k] = all.filter(function (h) { return h.status === k; }).length;
  });
  box.innerHTML = STATUS_ORDER.map(function (k) {
    var lbl = k === 'all' ? '전체' : STATUS[k].label;
    return '<button class="chip" data-f="' + k + '" aria-pressed="' + (S.filter === k ? 'true' : 'false') + '">' +
      lbl + ' <span class="n">' + counts[k] + '</span></button>';
  }).join('');
  box.querySelectorAll('[data-f]').forEach(function (b) {
    b.addEventListener('click', function () {
      S.filter = b.dataset.f;
      saveUi();
      renderHouseFilters(); renderHouseList(); renderHouseMap();
    });
  });
}

function renderHouseList() {
  renderHouseFilters();
  var list = visibleHouses();
  if (S.houseNbFilter) {
    list = list.filter(function (h) { return h.neighborhood === S.houseNbFilter; });
  }
  $('houseCount').textContent = liveHouses().length;
  $('tabHouseCnt').textContent = liveHouses().length ? ' ' + liveHouses().length : '';
  var box = $('houseList');
  if (S.houseNbFilter) {
    var bar = document.createElement('div');
    bar.className = 'note';
    bar.style.margin = '0 0 8px';
    bar.innerHTML = esc(S.houseNbFilter) + ' 매물만 보는 중 <button id="clearNbFilter" style="float:right;font-weight:800;color:#1B64DA">전체 보기</button>';
    box.innerHTML = '';
    box.appendChild(bar);
    bar.querySelector('#clearNbFilter').onclick = function () { S.houseNbFilter = ''; renderHouseList(); };
  } else {
    box.innerHTML = '';
  }
  if (!list.length) {
    var e = document.createElement('div');
    e.className = 'empty';
    e.innerHTML = '<b>아직 매물이 없어요</b>마음에 드는 집을 하나 적어 두면 지도에 핀이 생깁니다.<button class="btn-primary" id="emptyAdd">+ 첫 매물 추가</button>';
    box.appendChild(e);
    e.querySelector('#emptyAdd').onclick = function () { openHouseEditor(''); };
    return;
  }
  list.forEach(function (h) {
    var c = STATUS[h.status] || STATUS.interested;
    var el = document.createElement('button');
    el.className = 'h-card' + (h.id === S.selHouse ? ' sel' : '');
    var specs = '';
    if (h.landArea) specs += '<span class="tag">대지 ' + num(h.landArea).toLocaleString('ko-KR') + '㎡</span>';
    if (h.floorArea) specs += '<span class="tag">건물 ' + num(h.floorArea).toLocaleString('ko-KR') + '㎡</span>';
    if (h.builtYear) specs += '<span class="tag">' + esc(h.builtYear) + '년</span>';
    if (h.landType) specs += '<span class="tag">' + esc(h.landType) + '</span>';
    if (h.septic) specs += '<span class="tag">정화조 ' + esc(shortChip(h.septic, 14)) + '</span>';
    if (h.insulation) specs += '<span class="tag">단열 ' + esc(shortChip(h.insulation, 12)) + '</span>';
    el.innerHTML = '<div class="h-top"><div class="h-main">' +
      '<span class="badge" style="background:' + c.soft + ';color:' + c.ink + '">' + c.emoji + ' ' + c.label + '</span>' +
      (h.example ? '<span class="badge example-flag" style="display:inline-flex;margin-left:4px">예시</span>' : '') +
      '<h3>' + esc(h.name) + '</h3>' +
      '<p class="h-sub">' + esc(h.neighborhood || '동네 미지정') + (h.road ? ' · ' + esc(h.road) : '') + '</p></div>' +
      '<div class="h-price"><strong>' + money(h.price) + '</strong><small>' + (num(h.price) ? '만원' : '가격 미정') + '</small></div></div>' +
      '<div class="h-spec">' + specs + '</div>' +
      (h.pros ? '<p class="h-pros">👍 ' + esc(h.pros) + '</p>' : '');
    el.addEventListener('click', function () { openHouseDetail(h.id); });
    box.appendChild(el);
  });
}

/* ------------------------------------------------------------------ 매물 상세 */
var houseDetailId = '';
function directionsHtml(la, ln, name) {
  var n = encodeURIComponent(name || '매물');
  return '<div class="link-list" style="margin-top:6px">' +
    '<a href="https://map.kakao.com/link/to/' + n + ',' + num(la) + ',' + num(ln) + '" target="_blank" rel="noopener">🟡 카카오맵 길찾기 <span class="go">↗</span></a>' +
    '<a href="https://map.naver.com/v5/?c=' + num(ln) + ',' + num(la) + ',15,0,0,0,dh" target="_blank" rel="noopener">🟢 네이버지도로 보기 <span class="go">↗</span></a>' +
    '<a href="https://www.google.com/maps/search/?api=1&query=' + num(la) + ',' + num(ln) + '" target="_blank" rel="noopener">🔵 구글지도 길찾기 <span class="go">↗</span></a>' +
    '</div>';
}

function linkListHtml(links) {
  var rows = String(links || '').split(/\n+/).map(function (s) { return s.trim(); }).filter(Boolean);
  var out = '';
  rows.forEach(function (line) {
    var label = '', url = line;
    if (line.indexOf('|') > -1) {
      var parts = line.split('|');
      label = parts[0].trim();
      url = parts.slice(1).join('|').trim();
    }
    if (!isUrl(url)) return;
    if (!label) label = hostLabel(url);
    out += '<a href="' + esc(url) + '" target="_blank" rel="noopener">🔗 ' + esc(label) + '<span class="go">↗</span></a>';
  });
  return out ? '<div class="link-list" style="margin-top:6px">' + out + '</div>' : '';
}

function openHouseDetail(id) {
  var h = getHouse(id);
  if (!h) return;
  houseDetailId = id;
  var c = STATUS[h.status] || STATUS.interested;
  $('sheetHouseTitle').textContent = h.name;
  var box = function (k, label, wide) {
    if (!h[k] && h[k] !== 0) return '';
    return '<div class="d-box' + (wide ? ' wide' : '') + '"><div class="k">' + label + '</div><div class="v">' + esc(h[k]) + '</div></div>';
  };
  var spec = '<div class="d-grid">' +
    '<div class="d-box"><div class="k">💰 매매가</div><div class="v">' + (num(h.price) ? money(h.price) + '만원' : '미정') + '</div></div>' +
    '<div class="d-box"><div class="k">📐 대지 / 건물</div><div class="v">' +
      (num(h.landArea) ? num(h.landArea).toLocaleString('ko-KR') + '㎡ (' + pyeong(h.landArea) + '평)' : '—') + '<br>' +
      (num(h.floorArea) ? num(h.floorArea).toLocaleString('ko-KR') + '㎡ (' + pyeong(h.floorArea) + '평)' : '—') + '</div></div>' +
    '<div class="d-box"><div class="k">🏗️ 건축연도 / 지목</div><div class="v">' + (h.builtYear ? esc(h.builtYear) + '년' : '—') + ' / ' + esc(h.landType || '—') + '</div></div>' +
    '<div class="d-box"><div class="k">🚧 도로 접면</div><div class="v">' + esc(h.road || '—') + '</div></div>' +
    box('septic', '🚽 정화조', true) + box('insulation', '🧱 단열', true) +
    '</div>';
  var pros = h.pros ? '<div class="d-box wide" style="grid-column:1/-1;margin-top:8px"><div class="k">👍 장점</div><div class="v">' + esc(h.pros) + '</div></div>' : '';
  var cons = h.cons ? '<div class="d-box wide" style="grid-column:1/-1;margin-top:8px"><div class="k">👎 단점</div><div class="v">' + esc(h.cons) + '</div></div>' : '';
  var html = '<div class="d-hero"><div class="ava" style="background:' + c.soft + ';color:' + c.ink + '">' + c.emoji + '</div><div>' +
    '<h3>' + esc(h.name) + '</h3><p>' + esc(h.neighborhood || '동네 미지정') + ' · ' + (num(h.price) ? money(h.price) + '만원' : '가격 미정') + '</p></div></div>' +
    (h.example ? '<div class="note warn" style="margin-bottom:10px">이 카드는 <b>예시</b>입니다. 실제 매물이 아니며, 지우고 내 매물을 넣으면 됩니다.</div>' : '') +
    spec + pros + cons +
    (h.memo ? '<div class="d-sum" style="margin-top:10px;white-space:pre-wrap">' + esc(h.memo) + '</div>' : '') +
    (linkListHtml(h.links) ? '<div style="margin-top:10px">' + linkListHtml(h.links) + '</div>' : '') +
    (hasPoint(h) ? '<div style="margin-top:10px"><div class="lab" style="font-size:11px;font-weight:800;color:var(--muted);margin:0 2px 4px">길찾기</div>' + directionsHtml(h.lat, h.lng, h.name) + '</div>'
      : '<div class="note warn" style="margin-top:10px">지도 위치를 아직 찍지 않았습니다. 수정에서 지도를 눌러 위치를 넣어 두세요.</div>') +
    '<div class="field" style="margin-top:12px"><label>리모델링 보드</label>' +
    '<button class="btn-soft" id="goBoard" style="width:100%">🛠️ 이 집 리모델링 보드 열기</button></div>';

  $('houseDetail').innerHTML = html;
  $('houseFoot').innerHTML =
    '<button class="btn-danger" id="houseDel">삭제</button>' +
    '<button class="btn-line" id="houseEdit">수정</button>' +
    '<button class="btn-primary" id="houseGo">길찾기</button>';
  $('houseDel').onclick = function () {
    confirmAsk('「' + h.name + '」을(를) 목록에서 지울까요?<br><span style="color:#8B95A1;font-size:12px">기록은 시트에 deleted 표시로 남습니다.</span>', '삭제').then(function (ok) {
      if (!ok) return;
      h.deleted = true; h.updatedAt = nowISO();
      saveLocal(); schedulePush();
      closeSheet($('sheetHouse'));
      renderHouseList(); renderHouseMap();
      toast('매물을 지웠어요');
    });
  };
  $('houseEdit').onclick = function () { closeSheet($('sheetHouse')); openHouseEditor(h.id); };
  $('houseGo').onclick = function () {
    if (hasPoint(h)) window.open('https://www.google.com/maps/dir/?api=1&destination=' + num(h.lat) + ',' + num(h.lng), '_blank');
    else toast('위치를 먼저 찍어 주세요', true);
  };
  $('goBoard').onclick = function () {
    S.board = h.id;
    ensureBoard(h.id);
    saveUi();
    closeSheet($('sheetHouse'));
    selectTab('remodel');
  };
  $('houseFoot').querySelector('.btn-primary').style.flex = '0 0 auto';
  openSheet($('sheetHouse'));
  S.selHouse = id;
  renderHouseList();
  if (maps.houses && hasPoint(h)) maps.houses.setView([h.lat, h.lng], 14, { animate: true });
}

/* ------------------------------------------------------------------ 매물 추가/수정 */
var houseEditId = '';
var housePick = { lat: 0, lng: 0 };
var houseStatus = 'interested';

function openHouseEditor(id) {
  houseEditId = id || '';
  var h = id ? getHouse(id) : null;
  $('sheetHouseEditTitle').textContent = h ? '매물 수정' : '매물 추가';
  var sel = $('hNb');
  var nbs = liveNbs();
  sel.innerHTML = '<option value="">동네 선택 안 함</option>' + nbs.map(function (n) {
    return '<option value="' + esc(n.name) + '">' + esc(n.name) + '</option>';
  }).join('') + '<option value="__etc">직접 입력</option>';
  sel.value = h ? (h.neighborhood || '') : (S.selNb && getNb(S.selNb) ? getNb(S.selNb).name : '');
  if (sel.value && !Array.prototype.some.call(sel.options, function (o) { return o.value === sel.value; })) sel.value = '';
  $('hName').value = h ? h.name : '';
  $('hPrice').value = h && h.price ? h.price : '';
  $('hLand').value = h && h.landArea ? h.landArea : '';
  $('hFloor').value = h && h.floorArea ? h.floorArea : '';
  $('hYear').value = h && h.builtYear ? h.builtYear : '';
  var lt = (h && h.landType) || '대지';
  var known = ['대지', '전', '답', '임야', '대지+도로'];
  if (known.indexOf(lt) > -1) { $('hLandType').value = lt; $('hLandTypeEtc').value = ''; }
  else { $('hLandType').value = '기타'; $('hLandTypeEtc').value = lt; }
  $('hRoad').value = h ? (h.road || '') : '';
  $('hSeptic').value = h ? (h.septic || '') : '';
  $('hInsul').value = h ? (h.insulation || '') : '';
  $('hLinks').value = h ? (h.links || '') : '';
  $('hPros').value = h ? (h.pros || '') : '';
  $('hCons').value = h ? (h.cons || '') : '';
  $('hMemo').value = h ? (h.memo || '') : '';
  $('hLat').value = h && h.lat ? h.lat : '';
  $('hLng').value = h && h.lng ? h.lng : '';
  houseStatus = (h && h.status) || 'interested';
  setStatusSeg();
  housePick.lat = h ? num(h.lat) : 0;
  housePick.lng = h ? num(h.lng) : 0;
  $('hCoord').textContent = (housePick.lat || housePick.lng) ? coordText(housePick.lat, housePick.lng) : '지도를 눌러 위치를 찍으세요';
  openSheet($('sheetHouseEdit'));
  setTimeout(function () {
    var center = housePick.lat || housePick.lng ? [housePick.lat, housePick.lng] : (maps.houses ? maps.houses.getCenter() : null);
    openPicker('pickMapHouse', 'house', center ? center.lat || center[0] : 0, center ? center.lng || center[1] : 0, function (la, ln) {
      housePick.lat = la; housePick.lng = ln;
      $('hLat').value = la.toFixed(6);
      $('hLng').value = ln.toFixed(6);
      $('hCoord').textContent = coordText(la, ln);
    });
  }, 220);
}
function setStatusSeg() {
  $('hStatusSeg').querySelectorAll('[data-st]').forEach(function (b) {
    b.setAttribute('aria-pressed', b.dataset.st === houseStatus ? 'true' : 'false');
  });
}
function closeHouseEditor() {
  closePicker('pickMapHouse');
  closeSheet($('sheetHouseEdit'));
}

function saveHouseEditor() {
  var name = $('hName').value.trim();
  if (!name) { toast('매물 이름을 넣어 주세요', true); return; }
  var t = nowISO();
  var h = houseEditId ? getHouse(houseEditId) : null;
  var isNew = !h;
  if (!h) {
    h = { id: uid('h'), createdAt: t, deleted: false, example: false };
    S.houses.push(h);
  }
  h.name = name;
  h.neighborhood = $('hNb').value === '__etc' ? '직접 입력' : $('hNb').value;
  h.status = houseStatus;
  h.price = $('hPrice').value ? num($('hPrice').value) : '';
  h.landArea = $('hLand').value ? num($('hLand').value) : '';
  h.floorArea = $('hFloor').value ? num($('hFloor').value) : '';
  h.builtYear = $('hYear').value ? num($('hYear').value) : '';
  h.landType = $('hLandType').value === '기타' ? ($('hLandTypeEtc').value.trim() || '기타') : $('hLandType').value;
  h.road = $('hRoad').value.trim();
  h.septic = $('hSeptic').value.trim();
  h.insulation = $('hInsul').value.trim();
  h.links = $('hLinks').value.trim();
  h.pros = $('hPros').value.trim();
  h.cons = $('hCons').value.trim();
  h.memo = $('hMemo').value.trim();
  h.lat = $('hLat').value ? num($('hLat').value) : (housePick.lat || 0);
  h.lng = $('hLng').value ? num($('hLng').value) : (housePick.lng || 0);
  h.updatedAt = t;
  saveLocal(); schedulePush();
  closeHouseEditor();
  ensureBoard(h.id);
  S.selHouse = h.id;
  renderHouseList(); renderHouseMap();
  toast(isNew ? '매물을 추가했어요' : '매물을 수정했어요');
  if (isNew) openHouseDetail(h.id);
}

/* ------------------------------------------------------------------ 리모델링 */
function paletteFor(board) {
  var id = S.palette[board] || 'wood';
  return PALETTES.filter(function (p) { return p.id === id; })[0] || PALETTES[0];
}
function applyPalette(board) {
  var p = paletteFor(board);
  var panel = $('panel-remodel');
  panel.style.setProperty('--accent', p.accent);
  panel.style.setProperty('--accent-soft', p.soft);
  panel.style.setProperty('--emerald-deep', p.id === 'basalt' ? '#2B2F33' : (p.id === 'tangerine' ? '#B24A16' : '#078A62'));
  return p;
}

function renderBoardSelect() {
  var sel = $('boardSel');
  var opts = [{ id: DEFAULT_BOARD, name: BOARD_NAME }].concat(liveHouses().map(function (h) {
    return { id: h.id, name: h.name + (h.neighborhood ? ' · ' + h.neighborhood : '') };
  }));
  sel.innerHTML = opts.map(function (o) {
    return '<option value="' + esc(o.id) + '">' + esc(o.name) + '</option>';
  }).join('');
  if (!opts.some(function (o) { return o.id === S.board; })) S.board = DEFAULT_BOARD;
  sel.value = S.board;
}

function renderRemodel() {
  renderBoardSelect();
  ensureBoard(S.board);
  var p = applyPalette(S.board);
  var tasks = boardTasks(S.board);
  var work = tasks.filter(function (t) { return t.space !== CHECK_SPACE; });
  var checks = tasks.filter(function (t) { return t.space === CHECK_SPACE; });
  if (!checks.length) { checks = checkSeed(S.board); }

  var total = work.reduce(function (s, t) { return s + num(t.cost); }, 0);
  var doneSum = work.reduce(function (s, t) { return s + (t.done ? num(t.cost) : 0); }, 0);
  var bh = S.budgetHouse[S.board] || (S.board !== DEFAULT_BOARD ? S.board : '');
  var house = bh ? getHouse(bh) : null;
  var price = house ? num(house.price) : 0;
  var sum = total + price;

  $('budgetTotal').innerHTML = (total ? money(total) : '0') + '<small>만원</small>';
  $('budgetItems').textContent = work.length + '건';
  $('budgetDone').textContent = (doneSum ? money(doneSum) : '0') + '만원';
  $('budgetPrice').textContent = house ? (num(house.price) ? money(house.price) + '만원' : '가격 미정') : '넣지 않음';
  $('budgetSum').textContent = (sum ? money(sum) : '0') + '만원';
  var dPct = total ? Math.round(doneSum / total * 100) : 0;
  var bar = $('budgetBar');
  bar.children[0].style.width = dPct + '%';
  bar.children[1].style.width = (total ? 100 - dPct : 0) + '%';
  $('barLeft').textContent = '완료 ' + dPct + '% · ' + (doneSum ? money(doneSum) : '0') + '만원';
  $('barRight').textContent = '남은 ' + Math.round((total ? (total - doneSum) / total * 100 : 0)) + '% · ' + (total - doneSum ? money(total - doneSum) : '0') + '만원';
  $('budgetNote').textContent = house
    ? '매매가 ' + money(price) + '만원 + 공사비 ' + money(total) + '만원 = 총예산 ' + money(sum) + '만원입니다.'
    : '공사비 합계입니다. 「예산에 넣을 집」을 고르면 매매가까지 더해 총예산을 계산합니다.';

  var bsel = $('budgetHouse');
  bsel.innerHTML = '<option value="">매매가 넣지 않음</option>' + liveHouses().map(function (h) {
    return '<option value="' + esc(h.id) + '">' + esc(h.name) + ' · ' + (num(h.price) ? money(h.price) + '만원' : '가격 미정') + '</option>';
  }).join('');
  bsel.value = bh && getHouse(bh) ? bh : '';

  $('palRow').innerHTML = PALETTES.map(function (pp) {
    return '<button class="pal" data-pal="' + pp.id + '" aria-pressed="' + (pp.id === p.id ? 'true' : 'false') + '" style="--accent:' + pp.accent + '">' +
      '<span class="sw">' + pp.colors.map(function (c) { return '<i style="background:' + c + '"></i>'; }).join('') + '</span>' +
      '<b>' + esc(pp.name) + '</b><small>' + esc(pp.desc) + '</small></button>';
  }).join('');
  $('palRow').querySelectorAll('[data-pal]').forEach(function (b) {
    b.onclick = function () {
      S.palette[S.board] = b.dataset.pal;
      saveUi();
      renderRemodel();
      toast('팔레트를 바꿨어요');
    };
  });

  $('checkList').innerHTML = checks.map(function (c) {
    return '<div class="chk' + (c.done ? ' done' : '') + '" data-chk="' + esc(c.id) + '">' +
      '<button class="box" aria-label="체크">' + (c.done ? '✓' : '') + '</button>' +
      '<div class="ct"><b>' + esc(c.task) + '</b>' + (c.memo ? '<span>' + esc(c.memo) + '</span>' : '') + '</div></div>';
  }).join('');
  $('checkList').querySelectorAll('[data-chk]').forEach(function (row) {
    row.querySelector('button').onclick = function () {
      var c = S.remodels.filter(function (x) { return x.id === row.dataset.chk; })[0];
      if (!c) {
        c = checkSeed(S.board).filter(function (x) { return x.id === row.dataset.chk; })[0];
        if (!c) return;
        S.remodels.push(c);
      }
      c.done = !c.done;
      c.updatedAt = nowISO();
      saveLocal(); schedulePush();
      renderRemodel();
    };
  });

  var box = $('spaceList');
  box.innerHTML = SPACES.map(function (sp) {
    var items = work.filter(function (t) { return t.space === sp.key; }).sort(function (a, b) { return (a.done ? 1 : 0) - (b.done ? 1 : 0); });
    var cost = items.reduce(function (s, t) { return s + num(t.cost); }, 0);
    var rows = items.map(function (t) {
      return '<div class="task' + (t.done ? ' done' : '') + '" data-task="' + esc(t.id) + '">' +
        '<button class="box" aria-label="완료 체크">' + (t.done ? '✓' : '') + '</button>' +
        '<div class="tt"><b>' + esc(t.task) + '</b>' + (t.memo ? '<span>' + esc(t.memo) + '</span>' : '') + '</div>' +
        '<div class="cost">' + (num(t.cost) ? money(t.cost) + '만' : '—') + '</div></div>';
    }).join('');
    return '<div class="card space-card"><div class="space-head">' +
      '<div class="nm"><span class="em">' + sp.emoji + '</span>' + esc(sp.key) + '</div>' +
      '<span class="sum">' + (cost ? money(cost) + '만원' : '') + '</span>' +
      '<button class="add" data-addspace="' + esc(sp.key) + '" aria-label="' + esc(sp.key) + ' 항목 추가">+</button></div>' +
      (rows || '<div class="space-empty">아직 항목이 없어요. + 로 추가하세요.</div>') + '</div>';
  }).join('');
  box.querySelectorAll('[data-addspace]').forEach(function (b) {
    b.onclick = function () { openTaskEditor('', b.dataset.addspace); };
  });
  box.querySelectorAll('[data-task]').forEach(function (row) {
    row.querySelector('button.box').onclick = function (e) {
      e.stopPropagation();
      toggleTask(row.dataset.task);
    };
    row.querySelector('.tt').onclick = function () { openTaskEditor(row.dataset.task, ''); };
  });
}

function toggleTask(id) {
  var t = S.remodels.filter(function (x) { return x.id === id; })[0];
  if (!t) return;
  t.done = !t.done;
  t.updatedAt = nowISO();
  saveLocal(); schedulePush();
  renderRemodel();
}
function toggleCheck(id) {
  var c = S.remodels.filter(function (x) { return x.id === id; })[0];
  if (!c) return;
  c.done = !c.done;
  c.updatedAt = nowISO();
  saveLocal(); schedulePush();
  renderRemodel();
}

/* ------------------------------------------------------------------ 공사 항목 시트 */
var taskEditId = '';
function openTaskEditor(id, space) {
  taskEditId = id || '';
  var t = id ? S.remodels.filter(function (x) { return x.id === id; })[0] : null;
  $('sheetTaskTitle').textContent = t ? '공사 항목 수정' : '공사 항목 추가';
  $('tSpace').innerHTML = SPACES.map(function (s) {
    return '<option value="' + esc(s.key) + '">' + s.emoji + ' ' + esc(s.key) + '</option>';
  }).join('');
  $('tSpace').value = t ? t.space : (space || SPACES[0].key);
  $('tTask').value = t ? t.task : '';
  $('tCost').value = t && num(t.cost) ? t.cost : '';
  $('tMemo').value = t ? (t.memo || '') : '';
  var foot = $('sheetTask').querySelector('.sheet-foot');
  var old = $('taskDel');
  if (old) old.remove();
  if (t) {
    var del = document.createElement('button');
    del.className = 'btn-danger';
    del.id = 'taskDel';
    del.textContent = '삭제';
    del.onclick = function () {
      confirmAsk('「' + t.task + '」 항목을 지울까요?', '삭제').then(function (ok) {
        if (!ok) return;
        t.deleted = true; t.updatedAt = nowISO();
        saveLocal(); schedulePush();
        closeSheet($('sheetTask'));
        renderRemodel();
        toast('항목을 지웠어요');
      });
    };
    foot.insertBefore(del, foot.firstChild);
  }
  openSheet($('sheetTask'));
  setTimeout(function () { $('tTask').focus(); }, 260);
}

function saveTaskEditor() {
  var task = $('tTask').value.trim();
  if (!task) { toast('할 일을 적어 주세요', true); return; }
  var t = taskEditId ? S.remodels.filter(function (x) { return x.id === taskEditId; })[0] : null;
  var isNew = !t;
  if (!t) {
    t = { id: uid('t'), board: S.board, done: false, deleted: false };
    S.remodels.push(t);
  }
  t.space = $('tSpace').value;
  t.task = task;
  t.cost = $('tCost').value ? num($('tCost').value) : 0;
  t.memo = $('tMemo').value.trim();
  t.updatedAt = nowISO();
  saveLocal(); schedulePush();
  closeSheet($('sheetTask'));
  renderRemodel();
  toast(isNew ? '항목을 추가했어요' : '항목을 수정했어요');
}

/* ------------------------------------------------------------------ 시트 열기/닫기 */
function openSheet(el) {
  el.classList.add('open');
  el.setAttribute('aria-hidden', 'false');
  document.body.style.overflow = 'hidden';
}
function closeSheet(el) {
  el.classList.remove('open');
  el.setAttribute('aria-hidden', 'true');
  if (!document.querySelector('.backdrop.open')) document.body.style.overflow = '';
}

var confirmResolve = null;
function confirmAsk(msg, okLabel) {
  $('confirmMsg').innerHTML = msg;
  $('confirmOk').textContent = okLabel || '확인';
  openSheet($('sheetConfirm'));
  return new Promise(function (resolve) { confirmResolve = resolve; });
}
function answerConfirm(v) {
  closeSheet($('sheetConfirm'));
  if (confirmResolve) { confirmResolve(v); confirmResolve = null; }
}

/* ------------------------------------------------------------------ 동기화 시트 */
function openSync() {
  $('syncUrl').value = S.url || '';
  setSync(S.sync);
  openSheet($('sheetSync'));
}

function exportJson() {
  var data = { app: APP_TAG, version: APP_VERSION, exportedAt: nowISO(), neighborhoods: S.neighborhoods, houses: S.houses, remodels: S.remodels };
  var blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  var a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'jeju-house-' + new Date().toISOString().slice(0, 10) + '.json';
  document.body.appendChild(a);
  a.click();
  setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
  toast('JSON 백업을 내려받았어요');
}

/* ------------------------------------------------------------------ 전체 렌더 */
function renderAll() {
  renderNearbyList();
  renderHouseList();
  renderRemodel();
  renderNearbyMap();
  renderHouseMap();
  updateFab();
}

/* ------------------------------------------------------------------ 이벤트 연결 */
function bindEvents() {
  document.querySelectorAll('.tab').forEach(function (b) {
    b.addEventListener('click', function () { selectTab(b.dataset.tab); });
  });
  $('syncChip').onclick = openSync;
  $('nbAdd').onclick = function () { openNbEditor(''); };
  $('nbAddMobile').onclick = function () { openNbEditor(''); };
  $('houseAdd').onclick = function () { openHouseEditor(''); };
  $('houseAddMobile').onclick = function () { openHouseEditor(''); };
  $('taskAdd').onclick = function () { openTaskEditor('', ''); };
  $('fabAdd').onclick = function () {
    if (S.view === 'nearby') openNbEditor('');
    else if (S.view === 'houses') openHouseEditor('');
    else openTaskEditor('', '');
  };

  $('nbEditSave').onclick = saveNbEditor;
  $('houseSave').onclick = saveHouseEditor;
  $('taskSave').onclick = saveTaskEditor;

  $('nLocate').onclick = function () {
    if (pickers['pickMapNb']) pickers['pickMapNb'].setView(JEJU_CENTER, JEJU_ZOOM);
  };
  $('hLocate').onclick = function () {
    if (pickers['pickMapHouse']) pickers['pickMapHouse'].setView(JEJU_CENTER, JEJU_ZOOM);
  };
  $('hStatusSeg').querySelectorAll('[data-st]').forEach(function (b) {
    b.onclick = function () { houseStatus = b.dataset.st; setStatusSeg(); };
  });
  $('hLand').addEventListener('input', function () { });
  $('boardSel').onchange = function () {
    S.board = $('boardSel').value;
    saveUi();
    renderRemodel();
  };
  $('boardAddHouse').onclick = function () { openHouseEditor(''); };
  $('budgetHouse').onchange = function () {
    S.budgetHouse[S.board] = $('budgetHouse').value;
    saveUi();
    renderRemodel();
  };

  $('nbZoomIn').onclick = function () { if (maps.near) maps.near.zoomIn(); };
  $('nbZoomOut').onclick = function () { if (maps.near) maps.near.zoomOut(); };
  $('nbSat').onclick = function () { toggleSat(maps.near, 'near'); };
  $('hZoomIn').onclick = function () { if (maps.houses) maps.houses.zoomIn(); };
  $('hZoomOut').onclick = function () { if (maps.houses) maps.houses.zoomOut(); };
  $('hSat').onclick = function () { toggleSat(maps.houses, 'houses'); };

  $('syncConnect').onclick = function () {
    var v = normalizeUrl($('syncUrl').value);
    if (!v) { toast('/exec 로 끝나는 Apps Script 주소를 넣어 주세요', true); return; }
    setUrl(v, true);
    closeSheet($('sheetSync'));
    pullAll(false);
  };
  $('syncNow').onclick = function () { pullAll(false); };
  $('syncDisconnect').onclick = function () {
    confirmAsk('이 기기에서 시트 연결을 끊을까요?<br><span style="color:#8B95A1;font-size:12px">기기에 저장된 기록은 그대로 남습니다.</span>', '연결 해제').then(function (ok) {
      if (!ok) return;
      S.url = '';
      try { localStorage.removeItem(LS.url); } catch (e) { }
      setSync('local');
      $('syncUrl').value = '';
      toast('연결을 끊었어요 · 기기 저장으로 돌아갑니다');
    });
  };
  $('exportJson').onclick = exportJson;

  $('confirmOk').onclick = function () { answerConfirm(true); };
  $('sheetConfirm').querySelectorAll('[data-close]').forEach(function (b) {
    b.addEventListener('click', function () { answerConfirm(false); });
    b.onclick = function () { answerConfirm(false); };
  });

  document.querySelectorAll('.backdrop').forEach(function (bd) {
    bd.addEventListener('click', function (e) {
      if (e.target !== bd) return;
      if (bd.id === 'sheetConfirm') { answerConfirm(false); return; }
      if (bd.id === 'sheetHouseEdit') { closeHouseEditor(); return; }
      if (bd.id === 'sheetNbEdit') { closeNbEditor(); return; }
      closeSheet(bd);
    });
    bd.querySelectorAll('[data-close]').forEach(function (b) {
      b.addEventListener('click', function () {
        if (bd.id === 'sheetConfirm') { answerConfirm(false); return; }
        if (bd.id === 'sheetHouseEdit') { closeHouseEditor(); return; }
        if (bd.id === 'sheetNbEdit') { closeNbEditor(); return; }
        closeSheet(bd);
      });
    });
  });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') {
      var open = document.querySelector('.backdrop.open');
      if (open) {
        if (open.id === 'sheetConfirm') answerConfirm(false);
        else if (open.id === 'sheetHouseEdit') closeHouseEditor();
        else if (open.id === 'sheetNbEdit') closeNbEditor();
        else closeSheet(open);
      }
    }
  });

  window.addEventListener('resize', debounce(function () {
    Object.keys(maps).forEach(function (k) { if (maps[k]) maps[k].invalidateSize(); });
  }, 180));
}

/* ------------------------------------------------------------------ 시작 */
function init() {
  loadLocal();
  bindEvents();
  setSync(S.url ? (S.sync === 'error' ? 'error' : 'local') : 'local');
  var hashUrl = readHash();
  if (hashUrl && hashUrl !== S.url) { setUrl(hashUrl, true); }
  if (S.url) { setSync('syncing', '연결 중'); pullAll(true); }
  else setSync('local');

  selectTab(S.view || 'nearby', true);

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('sw.js').catch(function () { });
  }
  ui.ready = true;
  window.__JH_READY = true;
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
