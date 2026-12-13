/**
 * 제주 하우스 아카이브 — 구글 시트 백엔드 (Google Apps Script) v1.0.0
 * =====================================================================
 * 동네 · 매물 · 리모델링 기록을 구글 시트에 쌓고, 웹앱(jeju-house)이 읽고 씁니다.
 *
 * ── 설치 (한 번만, 약 5분) ────────────────────────────────────────────
 *  1. 「[비공개] 제주 하우스 아카이브」 스프레드시트를 엽니다.
 *  2. 확장 프로그램 → Apps Script 를 엽니다.
 *  3. 기본 Code.gs 내용을 모두 지우고 이 파일 내용을 그대로 붙여 넣고 저장합니다.
 *  4. (선택) 편집기에서 setupSheets 를 한 번 실행하면 세 탭의 서식이 잡힙니다.
 *  5. 배포 → 새 배포 → 유형(⚙) = 웹 앱
 *       · 설명: 제주 하우스 아카이브 백엔드
 *       · 다음 사용자로 실행: 나
 *       · 액세스 권한: 모든 사용자   ← 폰·아이패드에서 열려면 반드시 이 값
 *     → 배포 → 권한 검토/허용(내 계정) → 웹 앱 URL(.../exec) 복사
 *  6. 앱 위쪽 「기기 저장」 버튼 → 주소를 붙여 넣고 [연결].
 *     연결되면 주소창이 ...index.html#s=<웹앱주소> 형태가 되고, 그 주소를 홈 화면에 두면 다음부터 바로 연결됩니다.
 *
 *  코드를 고친 뒤에는 반드시 배포 → 배포 관리 → 수정(연필) → 버전: 새 버전 → 배포.
 *
 * ── 시트 구성 (없으면 자동으로 만듭니다) ─────────────────────────────
 *  · neighborhoods : 동네 9곳 + 내가 추가한 동네, 별점·메모
 *  · houses        : 매물 카드 (가격·땅·건물·지목·도로·정화조·단열·링크·장단점·위경도·창문방향)
 *  · remodel       : 리모델링 보드 (board = 'default'(내 이상형 제주집) 또는 매물 id)
 *                    space = 외관·지붕 / 거실 / 부엌 / 욕실 / 마당·돌담 / 서재·작업실 / 필수 점검
 *
 * ── API ─────────────────────────────────────────────────────────────
 *  GET  ?action=ping     연결 확인 { ok, app, version, now }
 *  GET  ?action=load     전체 읽기 { ok, neighborhoods, houses, remodels, savedAt }
 *  GET  ?callback=함수    JSONP 로 감싸 응답(앱은 fetch 를 씁니다)
 *  POST { action:'save', neighborhoods:[…], houses:[…], remodels:[…] }
 *       id + updatedAt 기준으로 병합 저장(다른 기기 기록을 지우지 않음)
 *
 * ── 안전장치 ────────────────────────────────────────────────────────
 *  · 빈 목록으로 기존 기록을 덮어쓰지 않습니다(clear:true 를 주지 않는 한 거부).
 *  · 저장 중에는 LockService 로 다른 기기의 동시 저장을 잠급니다.
 *  · 앱에서 지운 항목은 deleted=TRUE 로 행을 남깁니다(다른 기기에 삭제를 알리기 위해).
 *  · 시트에서 직접 고친 값도 updatedAt 이 더 최근이면 살아남습니다.
 *
 * 개인정보: 이 스크립트는 사용자 본인의 스프레드시트만 읽고 씁니다.
 *           웹 앱 주소(.../exec)를 아는 사람은 이 시트에 기록을 쓸 수 있으니 주소는 공유하지 마세요.
 */

/** 스프레드시트 ID. 시트에 붙인(컨테이너 바인딩) 스크립트라면 비워 두세요. */
var SHEET_ID = '';

var BACKEND_VERSION = '1.1.0';
var APP_TAG = 'jeju-house';

var TABS = { neighborhoods: 'neighborhoods', houses: 'houses', remodel: 'remodel' };

var HEAD = {
  neighborhoods: ['id', 'name', 'region', 'summary', 'airportMin', 'airportNote', 'market', 'hospital',
    'school', 'wind', 'humidity', 'fog', 'winter', 'mood', 'lat', 'lng', 'radiusKm', 'rating',
    'memo', 'custom', 'createdAt', 'updatedAt', 'deleted'],
  houses: ['id', 'name', 'neighborhood', 'status', 'price', 'landArea', 'floorArea', 'builtYear',
    'landType', 'road', 'septic', 'insulation', 'links', 'pros', 'cons', 'memo', 'lat', 'lng', 'facing',
    'createdAt', 'updatedAt', 'deleted'],
  remodel: ['id', 'board', 'space', 'task', 'cost', 'done', 'memo', 'createdAt', 'updatedAt', 'deleted']
};

var NUM_FIELDS = {
  neighborhoods: ['airportMin', 'lat', 'lng', 'radiusKm', 'rating'],
  houses: ['price', 'landArea', 'floorArea', 'builtYear', 'lat', 'lng', 'facing'],
  remodel: ['cost']
};
var BOOL_FIELDS = {
  neighborhoods: ['custom', 'deleted'],
  houses: ['deleted'],
  remodel: ['done', 'deleted']
};

/* ------------------------------------------------------------------ 라우팅 */

function doGet(e) {
  var p = (e && e.parameter) || {};
  var action = p.action || 'status';
  var callback = p.callback || '';
  try {
    if (action === 'ping') {
      return out_({ ok: true, app: APP_TAG, version: BACKEND_VERSION, now: new Date().toISOString() }, callback);
    }
    if (action === 'load') return out_(loadAll_(), callback);
    return out_({ ok: true, app: APP_TAG, version: BACKEND_VERSION, title: ss_().getName() }, callback);
  } catch (err) {
    return out_({ ok: false, error: errText_(err) }, callback);
  }
}

function doPost(e) {
  var req = {};
  try {
    req = JSON.parse((e && e.postData && e.postData.contents) || '{}');
  } catch (err) {
    return out_({ ok: false, error: '요청 본문(JSON)을 읽지 못했습니다.' });
  }
  try {
    var action = req.action || 'ping';
    if (action === 'ping') return out_({ ok: true, app: APP_TAG, version: BACKEND_VERSION });
    if (action === 'load') return out_(loadAll_());
    if (action === 'save') return out_(saveAll_(req));
    return out_({ ok: true, app: APP_TAG, version: BACKEND_VERSION });
  } catch (err) {
    return out_({ ok: false, error: errText_(err) });
  }
}

/** callback 이 있으면 JSONP(스크립트)로, 없으면 JSON 으로 응답합니다. */
function out_(obj, callback) {
  if (callback && /^[A-Za-z0-9_.$]+$/.test(String(callback))) {
    return ContentService.createTextOutput(callback + '(' + JSON.stringify(obj) + ');')
      .setMimeType(ContentService.MimeType.JAVASCRIPT);
  }
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function errText_(err) {
  return String((err && err.message) || err || '알 수 없는 오류');
}

function ss_() {
  return SHEET_ID ? SpreadsheetApp.openById(SHEET_ID) : SpreadsheetApp.getActive();
}

/* ------------------------------------------------------------------ 탭 준비 */

function tab_(key) {
  var ss = ss_();
  var name = TABS[key];
  var sh = ss.getSheetByName(name);
  var head = HEAD[key];
  if (!sh) {
    sh = ss.insertSheet(name);
    paintHeader_(sh, head);
  } else {
    ensureHeader_(sh, head);
  }
  return sh;
}

function paintHeader_(sh, head) {
  sh.getRange(1, 1, 1, head.length).setValues([head])
    .setBackground('#0FA97A').setFontColor('#ffffff').setFontWeight('bold');
  sh.setFrozenRows(1);
  sh.setRowHeight(1, 32);
  var widths = [];
  for (var i = 0; i < head.length; i++) {
    var h = head[i];
    var w = 110;
    if (h === 'id') w = 130;
    else if (h === 'name' || h === 'task' || h === 'summary') w = 220;
    else if (h === 'memo' || h === 'pros' || h === 'cons' || h === 'links' || h === 'mood') w = 260;
    else if (h === 'airportNote' || h === 'market' || h === 'hospital' || h === 'school') w = 200;
    else if (h === 'updatedAt' || h === 'createdAt') w = 170;
    else if (h === 'deleted' || h === 'done' || h === 'custom') w = 70;
    widths.push(w);
    try { sh.getRange(1, i + 1).setNote(NOTES[h] || ''); } catch (e) { }
  }
  for (var j = 0; j < widths.length; j++) sh.setColumnWidth(j + 1, widths[j]);
}

var NOTES = {
  id: '앱이 만든 고유 ID · 직접 바꾸지 마세요',
  board: "리모델링 보드 · 'default' = 내 이상형 제주집, 그 외는 매물 id",
  space: '외관·지붕 / 거실 / 부엌 / 욕실 / 마당·돌담 / 서재·작업실 / 필수 점검',
  price: '매매가 (만원)',
  lat: '위도 (지도 클릭으로 찍은 값)',
  lng: '경도',
  rating: '내 별점 0~5',
  status: 'interested 관심 / visit 임장예정 / candidate 후보 / hold 보류',
  deleted: '앱에서 지운 항목(TRUE) · 행은 남겨 다른 기기에 삭제를 알립니다',
  updatedAt: '마지막 수정 시각 · 기기 간 병합 기준',
  cost: '예상 공사비 (만원)'
};

function ensureHeader_(sh, head) {
  var first = sh.getRange(1, 1, 1, Math.max(head.length, 1)).getValues()[0];
  var empty = true;
  for (var i = 0; i < first.length; i++) if (String(first[i]).length) { empty = false; break; }
  var mismatch = false;
  if (!empty) {
    for (var j = 0; j < head.length; j++) {
      if (String(first[j] || '') !== String(head[j])) { mismatch = true; break; }
    }
  }
  if (empty || mismatch) paintHeader_(sh, head);
  return sh;
}

/* ------------------------------------------------------------------ 읽기 */

function loadAll_() {
  var ss = ss_();
  return {
    ok: true,
    app: APP_TAG,
    version: BACKEND_VERSION,
    savedAt: new Date().toISOString(),
    neighborhoods: readTab_(ss, 'neighborhoods'),
    houses: readTab_(ss, 'houses'),
    remodels: readTab_(ss, 'remodel', 'remodels')
  };
}

function readTab_(ss, key, outName) {
  var sh = ss.getSheetByName(TABS[key]);
  if (!sh || sh.getLastRow() < 2) return [];
  var head = HEAD[key];
  var width = Math.max(head.length, sh.getLastColumn());
  var values = sh.getRange(2, 1, sh.getLastRow() - 1, width).getValues();
  var out = [];
  for (var i = 0; i < values.length; i++) {
    var row = values[i];
    var obj = {};
    for (var c = 0; c < head.length; c++) {
      var f = head[c];
      var v = row[c];
      if (NUM_FIELDS[key].indexOf(f) >= 0) obj[f] = num_(v);
      else if (BOOL_FIELDS[key].indexOf(f) >= 0) obj[f] = bool_(v);
      else obj[f] = str_(v);
    }
    if (!obj.id) continue;
    out.push(obj);
  }
  return out;
}

/* ------------------------------------------------------------------ 저장 */

function saveAll_(req) {
  var lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    var ss = ss_();
    var saved = { neighborhoods: 0, houses: 0, remodels: 0 };
    saved.neighborhoods = writeTab_(ss, 'neighborhoods', req.neighborhoods, req);
    saved.houses = writeTab_(ss, 'houses', req.houses, req);
    saved.remodels = writeTab_(ss, 'remodel', req.remodels, req);
    return {
      ok: true, app: APP_TAG, version: BACKEND_VERSION, savedAt: new Date().toISOString(),
      saved: saved
    };
  } finally {
    lock.releaseLock();
  }
}

function writeTab_(ss, key, incoming, req) {
  var sh = tab_(key);
  var head = HEAD[key];
  var rows = sh.getLastRow() > 1 ? sh.getLastRow() - 1 : 0;
  var list = Array.isArray(incoming) ? incoming : null;
  if (!list) return 0;
  if (!list.length && rows > 0 && req && req.clear !== true) {
    // 빈 목록으로 기존 기록을 지우지 않습니다.
    return 0;
  }

  // 시트에 있는 행을 먼저 담고, 더 최근 것만 덮어씁니다.
  var byId = {};
  var order = [];
  if (rows > 0) {
    var old = sh.getRange(2, 1, rows, head.length).getValues();
    for (var i = 0; i < old.length; i++) {
      var oid = str_(old[i][0]).trim();
      if (!oid) continue;
      byId[oid] = old[i].slice();
      order.push(oid);
    }
  }

  var now = new Date().toISOString();
  for (var k = 0; k < list.length; k++) {
    var rec = list[k] || {};
    var id = str_(rec.id).trim();
    if (!id) continue;
    var prev = byId[id] || null;
    var prevUpd = prev ? str_(prev[head.indexOf('updatedAt')]) : '';
    var incUpd = str_(rec.updatedAt || rec.createdAt || '') || now;
    if (prev && prevUpd && incUpd < prevUpd) continue; // 시트가 더 최신
    if (!prev) order.push(id);
    byId[id] = toRow_(key, rec, prev, now);
  }

  var values = [];
  for (var o = 0; o < order.length; o++) {
    var r = byId[order[o]];
    if (r) values.push(r);
  }

  if (rows > 0) sh.getRange(2, 1, rows, head.length).clearContent();
  if (values.length) {
    sh.getRange(2, 1, values.length, head.length).setValues(values);
    sh.getRange(2, 1, values.length, head.length).setVerticalAlignment('middle');
  }
  return values.length;
}

function toRow_(key, rec, prev, now) {
  var head = HEAD[key];
  var row = [];
  for (var i = 0; i < head.length; i++) {
    var f = head[i];
    var v = rec[f];
    if (f === 'createdAt') {
      row.push(str_(v) || (prev ? str_(prev[i]) : '') || now);
    } else if (f === 'updatedAt') {
      row.push(str_(v) || (prev ? str_(prev[i]) : '') || now);
    } else if (BOOL_FIELDS[key].indexOf(f) >= 0) {
      row.push(bool_(v) ? 'TRUE' : 'FALSE');
    } else if (NUM_FIELDS[key].indexOf(f) >= 0) {
      row.push(v === '' || v === null || v === undefined ? '' : num_(v));
    } else {
      row.push(str_(v));
    }
  }
  return row;
}

/* ------------------------------------------------------------------ 도우미 */

function str_(v) { return v == null ? '' : String(v); }
function bool_(v) {
  var s = String(v == null ? '' : v).trim().toUpperCase();
  return s === 'TRUE' || s === '1' || s === 'Y' || s === 'YES' || s === 'O';
}
function num_(v) {
  if (v === '' || v === null || v === undefined) return 0;
  var n = Number(v);
  return isNaN(n) ? 0 : n;
}

/* ------------------------------------------------------------------ 처음 한 번 (선택) */

/** 편집기에서 한 번 실행하면 세 탭과 서식을 잡아 둡니다. 기록은 건드리지 않습니다. */
function setupSheets() {
  var ss = ss_();
  ['neighborhoods', 'houses', 'remodel'].forEach(function (key) {
    var sh = ss.getSheetByName(TABS[key]) || ss.insertSheet(TABS[key]);
    paintHeader_(sh, HEAD[key]);
    try { sh.setTabColor('#0FA97A'); } catch (e) { }
  });
  // 기본 'Sheet1' 정리
  var s1 = ss.getSheetByName('Sheet1') || ss.getSheetByName('시트1');
  if (s1 && s1.getLastRow() === 0 && ss.getSheets().length > 1) {
    try { ss.deleteSheet(s1); } catch (e) { }
  }
  return { ok: true, version: BACKEND_VERSION, sheet: ss.getName() };
}

/** 연결 확인용 점검 (편집기에서 실행) */
function selfCheck() {
  var set = setupSheets();
  var out = { ok: true, version: BACKEND_VERSION, sheet: ss_().getName(), setup: set.ok };
  try {
    out.counts = {
      neighborhoods: readTab_(ss_(), 'neighborhoods').length,
      houses: readTab_(ss_(), 'houses').length,
      remodels: readTab_(ss_(), 'remodel').length
    };
  } catch (e) { }
  return out;
}
