/* ============================================================
   GS이사 홈페이지 공통 방문·문의 분석 스크립트 (2026-12-21)
   ------------------------------------------------------------
   기록하는 이벤트 (2027-01-01 quote_step·kakao_click 추가)
     - phone_click                    : 전화(tel:) 버튼 클릭
     - quote_open                     : 상세 간편견적 창 열림
     - quote_step                     : 30초 간편견적 위저드 단계 이동 (step 1~5 또는 done)
     - kakao_click                    : 카톡 상담(/kakao/ · pf.kakao.com) 버튼 클릭
     - quick_callback_submit_attempt  : 히어로 '전화번호만 남기기' 콜백 전송 시도
     - quick_callback_submit_success  : 히어로 간편콜백 실제 접수(응답 {ok:true}) 확인
     - quick_callback_submit_error    : 히어로 간편콜백 전송 실패(네트워크·시간초과·HTTP·{ok:false})
     - detail_quote_submit_attempt    : 상세 간편견적 모달 신청(전송) 시도
     - detail_quote_submit_success    : 상세 간편견적 모달 실제 접수(응답 {ok:true}) 확인
     - detail_quote_submit_error      : 상세 간편견적 모달 전송 실패(네트워크·시간초과·HTTP·{ok:false})

   메타 픽셀 (2027-01-02 추가)
     - 모든 페이지에서 픽셀 초기화 + PageView 전송 (META_PIXEL_ID)
     - quick_callback_submit_success / detail_quote_submit_success → fbq('track','Lead')
       (중복 접수 duplicate:true 는 전환으로 세지 않음. 고객 번호·이름 등 개인정보는 보내지 않음)

   동작 방식
     1) window.dataLayer 에 이벤트 객체를 쌓습니다. (GTM·GA4 호환)
     2) localStorage 에 이벤트별 누적 횟수와 최근 50건 기록을 남깁니다.
        → GA4/Clarity ID가 없어도 홈페이지 방문자·문의 클릭 횟수를 확인 가능
     3) 아래 MEASUREMENT_ID(GA4) / CLARITY_ID(MS Clarity)에 실제 ID를
        넣으면 그때부터 해당 도구로도 자동 전송됩니다.
        비어 있으면 외부 네트워크 요청을 전혀 보내지 않습니다.
   ============================================================ */
(function(){
  'use strict';

  /* ▼▼ 2026-12-21 대표님 확정 ID: GA4 `GS이사 홈페이지 (gs2424.com)`, MS Clarity `GS이사 홈페이지` ▼▼ */
  var MEASUREMENT_ID = 'G-QVK4XS6L24';   /* GA4 측정 ID (스트림 ID 16597967773) */
  var CLARITY_ID     = 'zwjilfdo0z';     /* Microsoft Clarity 프로젝트 ID */
  /* ▼▼ 2026-12-23 네이버 검색광고 전환추적 공통 인증키 (`gs2424.com`) ▼▼ */
  var NAVER_WA_ID    = 's_b13d4ad09bc';
  /* ▼▼ 2027-01-02 메타 픽셀 — 데이터 세트 `GS이사 gs2424` (광고 계정 1729800462107560) ▼▼ */
  var META_PIXEL_ID  = '1590039836294586';
  /* ▲▲ 비어 있으면 외부 호출 없음 ▲▲ */

  var STORE_KEY  = 'gs2424_analytics_counts_v1';
  var RECENT_KEY = 'gs2424_analytics_recent_v1';
  var ATTR_KEY   = 'gs2424_attr_v1';
  var ALLOWED = {
    phone_click: 1,
    quote_open: 1,
    quote_step: 1,
    kakao_click: 1,
    quick_callback_submit_attempt: 1,
    quick_callback_submit_success: 1,
    quick_callback_submit_error: 1,
    detail_quote_submit_attempt: 1,
    detail_quote_submit_success: 1,
    detail_quote_submit_error: 1
  };

  function readAttr(){
    try { return JSON.parse(sessionStorage.getItem(ATTR_KEY) || 'null'); }
    catch (e) { return null; }
  }
  function saveAttr(a){
    try { sessionStorage.setItem(ATTR_KEY, JSON.stringify(a)); } catch (e) {}
  }
  function detectAttribution(){
    var q = {};
    var hasNaPm = false;
    try {
      var sp = new URLSearchParams(location.search || '');
      ['utm_source','utm_medium','utm_campaign','utm_term','utm_content','n_keyword','n_ad','n_rank','n_match','n_media'].forEach(function(k){
        var v = sp.get(k);
        if (v) q[k] = String(v).trim().slice(0, 80);
      });
      /* 2027-01-01 네이버 쇼핑·플레이스 광고 파라미터 NaPm (대소문자 구분) */
      var napm = sp.get('NaPm') || sp.get('napm') || sp.get('NAPM');
      if (napm && String(napm).trim()) hasNaPm = true;
    } catch (e) {}

    /* 2027-01-01: n_media 만 있거나 NaPm 만 있어도 네이버 광고클릭(naver / cpc)으로 잡는다 */
    var isNaverClick = !!(q.n_ad || q.n_keyword || q.n_media || hasNaPm);
    var hasCampaign = !!(q.utm_source || q.utm_medium || q.utm_campaign || q.utm_term || q.utm_content || isNaverClick);
    var saved = readAttr();
    if (hasCampaign) {
      /* 2027-01-01: sessionStorage 에 'direct' 등 예전 값이 이미 있어도,
         UTM·광고 파라미터가 새로 붙은 유입은 항상 새 값으로 덮어쓴다. */
      var fresh = {
        utm_source: q.utm_source || (isNaverClick ? 'naver' : ''),
        utm_medium: q.utm_medium || (isNaverClick ? 'cpc' : ''),
        utm_campaign: q.utm_campaign || '',
        utm_term: q.utm_term || q.n_keyword || '',
        utm_content: q.utm_content || '',
        n_rank: q.n_rank || '',
        referrer: (document.referrer || '').slice(0, 120),
        landing_path: location.pathname
      };
      saveAttr(fresh);
      return fresh;
    }
    if (saved) return saved;

    var ref = document.referrer || '';
    var src = 'direct';
    try {
      if (ref) {
        var host = (new URL(ref)).hostname.toLowerCase();
        if (host.indexOf('place.naver.com') !== -1) src = 'naver_place';
        else if (host.indexOf('search.naver.com') !== -1 || host.indexOf('naver.com') !== -1) src = 'naver_organic';
        else if (host.indexOf('google.') !== -1) src = 'google_organic';
        else if (host.indexOf('daum.net') !== -1 || host.indexOf('kakao.com') !== -1) src = 'daum_kakao';
        else if (host.indexOf('gs2424.com') !== -1) src = 'direct';
        else src = host.slice(0, 40);
      }
    } catch (e) {}
    var fallback = { utm_source: src, utm_medium: '', utm_campaign: '', utm_term: '', utm_content: '', n_rank: '', referrer: ref.slice(0, 120), landing_path: location.pathname };
    saveAttr(fallback);
    return fallback;
  }
  var ATTR = detectAttribution();

  /* 2026-12-25: 실제 첫 접속 페이지 경로(landing_path)를 `page:/storage/` 형태로 꼬리표 끝에 붙입니다.
     - 예) [유입: google_organic / page:/storage/]
     - 예) [유입: naver / cpc / powerlink_daejeon / page:/area/seo-gu/]
     - 예) [유입: direct / page:/]
     기존 UTM·direct·검색유입 꼬리표 앞부분은 그대로 유지합니다. */
  function landingPathOf(a){
    var lp = (a && typeof a.landing_path === 'string') ? a.landing_path : '';
    if (!lp) { try { lp = location.pathname || '/'; } catch (e) { lp = ''; } }
    lp = String(lp || '').split('?')[0].split('#')[0];
    if (!lp) return '';
    if (lp.charAt(0) !== '/') lp = '/' + lp;
    lp = lp.replace(/\/index\.html?$/i, '/');
    return lp.slice(0, 80);
  }

  function getSourceTag(){
    var a = readAttr() || ATTR;
    if (!a) return '';
    var parts = [];
    if (a.utm_source) parts.push(a.utm_source);
    if (a.utm_medium) parts.push(a.utm_medium);
    if (a.utm_campaign) parts.push(a.utm_campaign);
    if (a.utm_term) parts.push('kw:' + a.utm_term);
    if (a.n_rank) parts.push('r:' + a.n_rank);
    if (!parts.length) return '';
    var core = parts.join(' / ').slice(0, 120);
    var lp = landingPathOf(a);
    if (!lp) return '[유입: ' + core + ']';
    var pagePart = 'page:' + lp;
    /* 전체 120자 제한 안에서 page 꼬리표는 잘리지 않게 앞부분만 줄입니다. */
    var maxCore = 120 - pagePart.length - 3; /* ' / ' */
    if (maxCore < 1) maxCore = 1;
    if (core.length > maxCore) core = core.slice(0, maxCore);
    return '[유입: ' + (core + ' / ' + pagePart).slice(0, 120) + ']';
  }

  /* ================= 2026-12-24 부정클릭(광고 반복클릭) 감시 비콘 =================
     - 광고 유입(네이버 파워링크 등)으로 판단되는 방문(URL 파라미터)에서만 동작합니다.
     - 서버(iwinv sms.gs2424.com/api/ad-visit)가 요청자의 실제 IP를 읽어 JSONL로 기록하고,
       같은 IP가 24시간 내 광고클릭 3회 이상 & 견적 0건이면 노출제한 후보 IP로 보고합니다.
     - 화면 동작에는 전혀 관여하지 않는 비동기 전송입니다. */
  var FRAUD_ENDPOINT = 'https://sms.gs2424.com/api/ad-visit';
  var FRAUD_KEY = 'gs2424_fraud_v1';
  var FRAUD_AD_KEYS = ['n_media','n_keyword','n_ad','n_rank','n_query','utm_source','utm_medium','utm_campaign','NaPm'];

  function fraudRead(){
    try { return JSON.parse(sessionStorage.getItem(FRAUD_KEY) || 'null'); } catch (e) { return null; }
  }
  function fraudWrite(v){
    try { sessionStorage.setItem(FRAUD_KEY, JSON.stringify(v)); } catch (e) {}
  }
  function fraudNewVid(){
    var s = '';
    try {
      var c = window.crypto || window.msCrypto;
      if (c && c.getRandomValues){
        var a = new Uint8Array(12);
        c.getRandomValues(a);
        for (var i = 0; i < a.length; i++) s += ('0' + a[i].toString(16)).slice(-2);
      }
    } catch (e) {}
    if (!s) s = Date.now().toString(36) + Math.random().toString(36).slice(2, 12);
    return 'v' + s;
  }

  var fraud = null;
  try {
    var sp2 = new URLSearchParams(location.search || '');
    var adKeys = [], kw = '';
    for (var ai = 0; ai < FRAUD_AD_KEYS.length; ai++){
      var k = FRAUD_AD_KEYS[ai], val = sp2.get(k);
      if (val !== null && String(val).trim() !== ''){ adKeys.push(k); if (!kw) kw = String(val).trim().slice(0, 60); }
    }
    var kq = sp2.get('n_keyword') || sp2.get('utm_term') || '';
    if (kq) kw = String(kq).trim().slice(0, 60);
    var saved = fraudRead();
    var nowMs = Date.now();
    if (adKeys.length){
      fraud = { vid: fraudNewVid(), t0: nowMs, ad: true, kw: kw, submitted: false, interacted: false };
      fraudWrite(fraud);
    } else if (saved && saved.ad && saved.vid && (nowMs - (saved.t0 || 0) < 30 * 60 * 1000)){
      fraud = saved;
      fraud.submitted = !!saved.submitted;
      fraud.interacted = !!saved.interacted;
    }
  } catch (e) { fraud = null; }

  function fraudPayload(stayMs){
    return {
      vid: fraud.vid,
      url: String(location.href || '').slice(0, 500),
      ref: String(document.referrer || '').slice(0, 280),
      ts: Date.now(),
      stay_ms: Math.max(0, Math.min(43200000, Math.round(stayMs || 0))),
      interacted: !!fraud.interacted,
      submitted_quote: !!fraud.submitted,
      kw: fraud.kw || '',
      page: String(location.pathname || '/').slice(0, 150)
    };
  }
  function fraudSend(stayMs, useBeacon){
    if (!fraud) return;
    try {
      var body = JSON.stringify(fraudPayload(stayMs));
      if (useBeacon && navigator.sendBeacon){
        var blob = new Blob([body], { type: 'text/plain;charset=utf-8' });
        if (navigator.sendBeacon(FRAUD_ENDPOINT, blob)) return;
      }
      if (window.fetch){
        fetch(FRAUD_ENDPOINT, {
          method: 'POST', mode: 'cors', credentials: 'omit', keepalive: true,
          headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: body
        }).catch(function(){});
      }
    } catch (e) {}
  }
  function fraudStay(){ return fraud ? (Date.now() - (fraud.t0 || Date.now())) : 0; }

  if (fraud){
    /* 1) 진입 비콘: 렌더링을 막지 않도록 잠시 뒤 전송 */
    setTimeout(function(){ fraudSend(0, false); }, 1200);
    /* 2) 상호작용 표시 */
    var markInteract = function(){
      if (!fraud || fraud.interacted) return;
      fraud.interacted = true; fraudWrite(fraud);
    };
    ['scroll','keydown','touchstart','pointerdown','mousedown'].forEach(function(ev){
      try { window.addEventListener(ev, markInteract, { passive: true, once: true }); } catch (e) { window.addEventListener(ev, markInteract); }
    });
    /* 3) 페이지를 떠날 때 체류시간 최종 전송 */
    var sendFinal = function(){ if (fraud) fraudSend(fraudStay(), true); };
    try {
      window.addEventListener('pagehide', sendFinal);
      document.addEventListener('visibilitychange', function(){ if (document.visibilityState === 'hidden') sendFinal(); });
    } catch (e) {}
  }

  window.dataLayer = window.dataLayer || [];
  function gtag(){ window.dataLayer.push(arguments); }
  if (!window.gtag) window.gtag = gtag;

  var gaReady = false;
  var clarityReady = false;
  var naverReady = false;
  var metaReady = false;
  var naverQueue = [];

  if (MEASUREMENT_ID) {
    var ga = document.createElement('script');
    ga.async = true;
    ga.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(MEASUREMENT_ID);
    document.head.appendChild(ga);
    window.gtag('js', new Date());
    window.gtag('config', MEASUREMENT_ID);
    gaReady = true;
  }

  if (CLARITY_ID) {
    (function(c, l, a, r, i, t, y){
      c[a] = c[a] || function(){ (c[a].q = c[a].q || []).push(arguments); };
      t = l.createElement(r); t.async = 1;
      t.src = 'https://www.clarity.ms/tag/' + encodeURIComponent(i);
      y = l.getElementsByTagName(r)[0];
      if (y && y.parentNode) y.parentNode.insertBefore(t, y);
    })(window, document, 'clarity', 'script', CLARITY_ID);
    clarityReady = true;
  }

  /* 메타 픽셀 기본 코드 (connect.facebook.net/fbevents.js) */
  if (META_PIXEL_ID) {
    (function(f, b, e, v, n, t, s){
      if (f.fbq) return; n = f.fbq = function(){ n.callMethod ?
        n.callMethod.apply(n, arguments) : n.queue.push(arguments); };
      if (!f._fbq) f._fbq = n; n.push = n; n.loaded = !0; n.version = '2.0';
      n.queue = []; t = b.createElement(e); t.async = !0; t.src = v;
      s = b.getElementsByTagName(e)[0];
      if (s && s.parentNode) s.parentNode.insertBefore(t, s); else b.head.appendChild(t);
    })(window, document, 'script', 'https://connect.facebook.net/en_US/fbevents.js');
    window.fbq('init', META_PIXEL_ID);
    window.fbq('track', 'PageView');
    metaReady = true;
  }

  /* 네이버 검색광고 전환추적 (wcslog.js · 공통 + 전환) */
  function flushNaverQueue(){
    if (!window.wcs) return;
    while (naverQueue.length) {
      var ev = naverQueue.shift();
      try {
        window.wcs.trans(ev);
      } catch (e) {}
    }
  }
  if (NAVER_WA_ID) {
    if (!window.wcs_add) window.wcs_add = {};
    window.wcs_add['wa'] = NAVER_WA_ID;
    window._nasa = window._nasa || {};
    var nw = document.createElement('script');
    nw.async = true;
    nw.src = 'https://wcs.naver.net/wcslog.js';
    nw.onload = function(){
      try {
        if (window.wcs) {
          window.wcs.inflow('gs2424.com');
          if (typeof window.wcs_do === 'function') window.wcs_do(window._nasa);
          naverReady = true;
          flushNaverQueue();
        }
      } catch (e) {}
    };
    document.head.appendChild(nw);
  }

  function readCounts(){
    try { return JSON.parse(localStorage.getItem(STORE_KEY) || '{}') || {}; }
    catch (e) { return {}; }
  }
  function writeCounts(c){
    try { localStorage.setItem(STORE_KEY, JSON.stringify(c)); } catch (e) {}
  }

  function track(name, params){
    if (!ALLOWED[name]) return null;
    params = params || {};

    var payload = {
      event: name,
      page_path: location.pathname,
      page_location: location.href,
      page_title: document.title,
      referrer: document.referrer || ''
    };
    for (var k in params){
      if (Object.prototype.hasOwnProperty.call(params, k) && params[k] !== undefined && params[k] !== null){
        payload[k] = params[k];
      }
    }

    /* 1) dataLayer */
    window.dataLayer.push(payload);

    /* 2) localStorage 누적 카운터 + 최근 기록(최대 50건) */
    var counts = readCounts();
    counts[name] = (counts[name] || 0) + 1;
    counts.updated_at = new Date().toISOString();
    writeCounts(counts);

    try {
      var recent = JSON.parse(localStorage.getItem(RECENT_KEY) || '[]');
      if (!Array.isArray(recent)) recent = [];
      recent.push({
        event: name,
        t: Date.now(),
        path: location.pathname,
        source: params.source || ''
      });
      if (recent.length > 50) recent = recent.slice(-50);
      localStorage.setItem(RECENT_KEY, JSON.stringify(recent));
    } catch (e) {}

    /* 3) GA4 / Clarity / 네이버 검색광고 전환추적 */
    if (gaReady) window.gtag('event', name, params);
    if (clarityReady && typeof window.clarity === 'function') {
      try { window.clarity('set', 'gs_last_event', name); } catch (e) {}
    }
    /* 메타 픽셀: 간편견적·간편콜백 실제 접수 성공 → Lead (중복 접수는 제외, 개인정보 미전송) */
    if (metaReady && typeof window.fbq === 'function' && (name === 'quick_callback_submit_success' || name === 'detail_quote_submit_success')) {
      if (params.duplicate !== true) {
        try {
          window.fbq('track', 'Lead', {
            content_name: (name === 'detail_quote_submit_success') ? '간편견적 신청' : '간편콜백 신청',
            content_category: String(params.source || '').slice(0, 60)
          });
        } catch (e) {}
      }
    }
    /* 부정클릭 감시: 견적 접수 성공 → 같은 광고 방문(vid)에 '견적 1건' 표시 */
    if (fraud && (name === 'quick_callback_submit_success' || name === 'detail_quote_submit_success')) {
      fraud.submitted = true; fraud.interacted = true; fraudWrite(fraud);
      fraudSend(fraudStay(), true);
    }
    if (NAVER_WA_ID && (name === 'phone_click' || name === 'quick_callback_submit_success' || name === 'detail_quote_submit_success')) {
      var nEv = { type: 'lead', value: '1' };
      if (naverReady && window.wcs && typeof window.wcs.trans === 'function') {
        try { window.wcs.trans(nEv); } catch (e) {}
      } else {
        naverQueue.push(nEv);
      }
    }

    return payload;
  }

  /* 전화 버튼(tel: 링크) 클릭은 모든 페이지에서 자동 포착 */
  document.addEventListener('click', function(e){
    var el = e.target;
    while (el && el !== document && !(el.tagName === 'A' && el.getAttribute && el.getAttribute('href'))){
      el = el.parentNode;
    }
    if (!el || el === document || el.tagName !== 'A') return;
    var href = el.getAttribute('href') || '';
    if (href.indexOf('tel:') !== 0) return;
    track('phone_click', {
      source: el.getAttribute('data-analytics') || (typeof el.className === 'string' && el.className) || 'tel_link',
      place: el.getAttribute('data-place') || ''
    });
  }, true);

  /* 2027-01-01 카톡 상담(/kakao/ · 카카오톡 채널 pf.kakao.com) 버튼 클릭도 모든 페이지에서 자동 포착 */
  document.addEventListener('click', function(e){
    var el = e.target;
    while (el && el !== document && !(el.tagName === 'A' && el.getAttribute && el.getAttribute('href'))){
      el = el.parentNode;
    }
    if (!el || el === document || el.tagName !== 'A') return;
    var href = el.getAttribute('href') || '';
    var isKakao = (href.indexOf('/kakao') === 0 || href.indexOf('https://pf.kakao.com') === 0 || href.indexOf('http://pf.kakao.com') === 0);
    if (!isKakao) return;
    track('kakao_click', {
      source: el.getAttribute('data-analytics') || (typeof el.className === 'string' && el.className) || 'kakao_link',
      place: el.getAttribute('data-place') || ''
    });
  }, true);

  /* 다른 스크립트에서 호출할 수 있도록 공개 */
  window.GSAnalytics = {
    track: track,
    getAttribution: function(){ return readAttr() || ATTR; },
    getSourceTag: getSourceTag,
    getCounts: readCounts,
    getRecent: function(){
      try { return JSON.parse(localStorage.getItem(RECENT_KEY) || '[]'); }
      catch (e) { return []; }
    },
    resetCounts: function(){
      try { localStorage.removeItem(STORE_KEY); localStorage.removeItem(RECENT_KEY); } catch (e) {}
    },
    config: { MEASUREMENT_ID: MEASUREMENT_ID, CLARITY_ID: CLARITY_ID, NAVER_WA_ID: NAVER_WA_ID, META_PIXEL_ID: META_PIXEL_ID }
  };
})();
