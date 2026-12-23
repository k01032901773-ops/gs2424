/* ============================================================
   GS이사 홈페이지 공통 방문·문의 분석 스크립트 (2026-12-21)
   ------------------------------------------------------------
   기록하는 이벤트 (8가지 · 2026-12-21 간편콜백/상세견적 분리 + 성공/실패 확인)
     - phone_click                    : 전화(tel:) 버튼 클릭
     - quote_open                     : 상세 간편견적 창 열림
     - quick_callback_submit_attempt  : 히어로 '전화번호만 남기기' 콜백 전송 시도
     - quick_callback_submit_success  : 히어로 간편콜백 실제 접수(응답 {ok:true}) 확인
     - quick_callback_submit_error    : 히어로 간편콜백 전송 실패(네트워크·시간초과·HTTP·{ok:false})
     - detail_quote_submit_attempt    : 상세 간편견적 모달 신청(전송) 시도
     - detail_quote_submit_success    : 상세 간편견적 모달 실제 접수(응답 {ok:true}) 확인
     - detail_quote_submit_error      : 상세 간편견적 모달 전송 실패(네트워크·시간초과·HTTP·{ok:false})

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
  /* ▲▲ 비어 있으면 외부 호출 없음 ▲▲ */

  var STORE_KEY  = 'gs2424_analytics_counts_v1';
  var RECENT_KEY = 'gs2424_analytics_recent_v1';
  var ATTR_KEY   = 'gs2424_attr_v1';
  var ALLOWED = {
    phone_click: 1,
    quote_open: 1,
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
    try {
      var sp = new URLSearchParams(location.search || '');
      ['utm_source','utm_medium','utm_campaign','utm_term','utm_content','n_keyword','n_ad','n_rank','n_match','n_media'].forEach(function(k){
        var v = sp.get(k);
        if (v) q[k] = String(v).trim().slice(0, 80);
      });
    } catch (e) {}

    var hasCampaign = !!(q.utm_source || q.utm_medium || q.utm_campaign || q.utm_term || q.n_keyword || q.n_ad);
    var saved = readAttr();
    if (hasCampaign) {
      var fresh = {
        utm_source: q.utm_source || (q.n_ad || q.n_keyword ? 'naver' : ''),
        utm_medium: q.utm_medium || (q.n_ad || q.n_keyword ? 'cpc' : ''),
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
    return '[유입: ' + parts.join(' / ').slice(0, 120) + ']';
  }

  window.dataLayer = window.dataLayer || [];
  function gtag(){ window.dataLayer.push(arguments); }
  if (!window.gtag) window.gtag = gtag;

  var gaReady = false;
  var clarityReady = false;
  var naverReady = false;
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
    config: { MEASUREMENT_ID: MEASUREMENT_ID, CLARITY_ID: CLARITY_ID, NAVER_WA_ID: NAVER_WA_ID }
  };
})();
