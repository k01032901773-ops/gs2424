/* ============================================================
   GS이사 30초 간편견적 — 한 화면에 질문 하나 (탭 5단계)
   2027-01-01 신설 · 홈(/)과 /quote/ 공용 (2027-01-01 벤치마크: 24번가 30초 간편견적신청 4단계)
   ------------------------------------------------------------
   사용: <section class="qw" data-qw data-qw-source="home_hero" data-qw-path="/"></section>
   옵션: data-default-tag="[유입: meta_ad / page:/ad/]" — 현재 URL 에 UTM·네이버 광고 파라미터가 없을 때 쓸 기본 유입 꼬리표(메타 광고 전용 /ad/)
         파라미터가 있으면 analytics.js 의 getSourceTag() 값으로 바뀐다.
   흐름: ① 이사 종류 → ② 이사 날짜(손없는 날 달력 · 날짜 미정) → ③ 출발 지역 → ④ 도착 지역 → ⑤ 연락처
   전송: 기존 Apps Script 웹앱(CALLBACK_URL) 그대로 (name·tel·from·to·date·website)
   측정: analytics.js 의 detail_quote_submit_attempt / success / error (성공 시 네이버 전환·부정클릭 '견적 1건' 표시)
   ============================================================ */
(function(){
  'use strict';

  var CALLBACK_URL = 'https://script.google.com/macros/s/AKfycbzk3YaYPuCNVXRUO_xhSJVGfkzA690LeeaGpImWvpIIo1FeIvR1-PPy7up93L8Yuwxf/exec';
  var TIMEOUT_MS = 20000;
  var TOTAL = 5;

  var TYPES = [
    { v: '가정·포장이사', ic: '🏠', sub: '아파트 · 주택' },
    { v: '원룸·소형이사', ic: '📦', sub: '원룸 · 오피스텔' },
    { v: '보관이사', ic: '🏭', sub: '100평 직영 창고' },
    { v: '사무실·상가이사', ic: '🏢', sub: '소규모 이전' }
  ];
  /* 2027-01-01: 지방(대전·세종·계룡) 먼저, 나머지 지역 */
  var REGIONS = ['대전', '세종', '계룡', '충남', '충북', '서울', '경기', '인천', '대구', '부산', '울산', '전북', '전남', '경북', '경남', '강원', '제주', '기타'];

  /* 손없는 날 = 음력 9·10·19·20·29·30일.
     - 2026-12: 홈 손없는날 달력과 동일
     - 2027-01 ~ 2027-12: 한국천문연구원 음력 기준 공개 표 여러 곳 대조 (2027-01-01 확인) */
  var GOOD = {
    '2026-12': [7, 8, 17, 18, 27, 28],
    '2027-01': [6, 7, 16, 17, 26, 27],
    '2027-02': [5, 6, 15, 16, 25, 26],
    '2027-03': [7, 16, 17, 26, 27],
    '2027-04': [5, 6, 15, 16, 25, 26],
    '2027-05': [5, 14, 15, 24, 25],
    '2027-06': [3, 4, 13, 14, 23, 24],
    '2027-07': [3, 12, 13, 22, 23],
    '2027-08': [1, 10, 11, 20, 21, 30, 31],
    '2027-09': [9, 10, 19, 20, 29],
    '2027-10': [8, 9, 18, 19, 28],
    '2027-11': [6, 7, 16, 17, 26, 27],
    '2027-12': [6, 7, 16, 17, 26, 27]
  };
  var WD = ['일', '월', '화', '수', '목', '금', '토'];
  var CHEV = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 4 7 12l8 8" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  function pad(n){ return (n < 10 ? '0' : '') + n; }
  function isoOf(y, m, d){ return y + '-' + pad(m) + '-' + pad(d); }
  function goodList(y, m){ var a = GOOD[y + '-' + pad(m)]; return a || []; }
  function closest(el, sel){
    while (el && el !== el.ownerDocument){
      if (el.nodeType === 1 && el.matches ? el.matches(sel) : false) return el;
      if (el.nodeType === 1 && el.webkitMatchesSelector && el.webkitMatchesSelector(sel)) return el;
      el = el.parentNode;
    }
    return null;
  }

  function template(){
    var i, h = '';

    h += '<div class="qw-head">';
    h +=   '<div class="qw-headrow">';
    h +=     '<span class="qw-badge">30초 간편견적</span>';
    h +=     '<span class="qw-headr">';
    h +=       '<span class="qw-step" aria-live="polite"><b data-stepnum>1</b> / ' + TOTAL + '</span>';
    h +=       '<button type="button" class="qw-x" data-qw-close aria-label="닫기">✕</button>';
    h +=     '</span>';
    h +=   '</div>';
    h +=   '<div class="qw-prog" aria-hidden="true"><i class="on"></i><i></i><i></i><i></i><i></i></div>';
    h += '</div>';

    h += '<div class="qw-body">';

    /* 1 · 이사 종류 */
    h += '<div class="qw-pane on" data-pane="1">';
    h +=   '<h3 class="qw-q">어떤 이사인가요?</h3>';
    h +=   '<p class="qw-sub">한 가지만 눌러주세요</p>';
    h +=   '<div class="qw-cards">';
    for (i = 0; i < TYPES.length; i++){
      var t = TYPES[i];
      h += '<button type="button" class="qw-card" data-type="' + t.v + '"><span class="ic" aria-hidden="true">' + t.ic + '</span><b>' + t.v + '</b><small>' + t.sub + '</small></button>';
    }
    h +=   '</div>';
    h += '</div>';

    /* 2 · 이사 날짜 */
    h += '<div class="qw-pane" data-pane="2">';
    h +=   '<h3 class="qw-q">언제 이사하세요?</h3>';
    h +=   '<p class="qw-sub">손없는 날은 <i class="qw-dot"></i> 표시 · 날짜를 누르면 바로 넘어가요</p>';
    h +=   '<div class="qw-cal">';
    h +=     '<div class="qw-calhead"><button type="button" class="qw-nav" data-cal="-1" aria-label="이전 달">‹</button><b class="qw-cal-title"></b><button type="button" class="qw-nav" data-cal="1" aria-label="다음 달">›</button></div>';
    h +=     '<div class="qw-wk"><span class="sun">일</span><span>월</span><span>화</span><span>수</span><span>목</span><span>금</span><span class="sat">토</span></div>';
    h +=     '<div class="qw-days" role="group" aria-label="이사 날짜 선택"></div>';
    h +=   '</div>';
    h +=   '<button type="button" class="qw-ghost" data-undecided="1">날짜가 아직 안 정해졌어요 → 상담으로 진행</button>';
    h += '</div>';

    /* 3 · 출발 지역 */
    h += '<div class="qw-pane" data-pane="3">';
    h +=   '<div class="qw-info">';
    h +=     '<button type="button" class="qw-info-back" data-backtop aria-label="이전 단계">' + CHEV + '</button>';
    h +=     '<strong class="qw-info-title">출발지 정보</strong>';
    h +=     '<span class="qw-info-sp" aria-hidden="true"></span>';
    h +=   '</div>';
    h +=   '<h3 class="qw-q">1) 출발지 — 어디서 이사하세요?</h3>';
    h +=   '<p class="qw-sub">출발 지역을 눌러주세요</p>';
    h +=   '<div class="qw-regions" data-regions="from">';
    for (i = 0; i < REGIONS.length; i++) h += '<button type="button" class="qw-region" data-from="' + REGIONS[i] + '">' + REGIONS[i] + '</button>';
    h +=   '</div>';
    h += '</div>';

    /* 4 · 도착 지역 */
    h += '<div class="qw-pane" data-pane="4">';
    h +=   '<div class="qw-info">';
    h +=     '<button type="button" class="qw-info-back" data-backtop aria-label="이전 단계">' + CHEV + '</button>';
    h +=     '<strong class="qw-info-title">도착지 정보</strong>';
    h +=     '<span class="qw-info-sp" aria-hidden="true"></span>';
    h +=   '</div>';
    h +=   '<div class="qw-fromchip" data-from-chip></div>';
    h +=   '<h3 class="qw-q">2) 도착지 — 어디로 이사하세요?</h3>';
    h +=   '<p class="qw-sub">도착 지역을 눌러주세요</p>';
    h +=   '<div class="qw-regions" data-regions="to">';
    for (i = 0; i < REGIONS.length; i++) h += '<button type="button" class="qw-region" data-to="' + REGIONS[i] + '">' + REGIONS[i] + '</button>';
    h +=   '</div>';
    h += '</div>';

    /* 5 · 연락처 */
    h += '<div class="qw-pane" data-pane="5">';
    h +=   '<h3 class="qw-q">거의 다 왔어요! 연락처만 남겨주세요</h3>';
    h +=   '<div class="qw-sum">';
    h +=     '<div class="qw-sumline"><span>이사</span><b data-sum="type">-</b></div>';
    h +=     '<div class="qw-sumline"><span>날짜</span><b data-sum="date">-</b></div>';
    h +=     '<div class="qw-sumline"><span>이동</span><b data-sum="route">-</b></div>';
    h +=     '<button type="button" class="qw-edit" data-edit="1">선택 바꾸기</button>';
    h +=   '</div>';
    h +=   '<label class="qw-lb" for="qwTel">휴대폰 번호</label>';
    h +=   '<div class="qw-telbox"><span class="qw-telpre" aria-hidden="true">010 -</span><input class="qw-tel" id="qwTel" data-tel type="tel" inputmode="numeric" autocomplete="tel-national" maxlength="13" placeholder="1234-5678"></div>';
    h +=   '<p class="qw-err" data-err="tel" role="alert">휴대폰 번호를 정확히 입력해 주세요.</p>';
    h +=   '<label class="qw-agree" data-agree><input type="checkbox" data-consent><span>견적 상담을 위한 <b>개인정보 수집·이용에 동의</b>합니다 (필수)</span></label>';
    h +=   '<p class="qw-err" data-err="consent" role="alert">개인정보 수집·이용 동의가 필요합니다.</p>';
    h +=   '<button type="button" class="qw-submit" data-submit>무료 방문견적 신청</button>';
    h +=   '<p class="qw-err" data-err="send" role="alert">전송이 잠시 지연됐습니다. 다시 눌러주시거나 <a href="tel:1899-2488">1899-2488</a>로 전화 주세요.</p>';
    h +=   '<p class="qw-note">📞 신청 후 <b>10분 내</b> 확인 전화드립니다 · 급하시면 <a href="tel:1899-2488">1899-2488</a></p>';
    h +=   '<input type="text" class="qw-hp" data-website tabindex="-1" autocomplete="off" aria-hidden="true">';
    h += '</div>';

    /* 완료 */
    h += '<div class="qw-pane qw-done" data-pane="done">';
    h +=   '<div class="qw-done-ico" aria-hidden="true">✓</div>';
    h +=   '<strong class="qw-done-t" data-done-title>신청 완료!</strong>';
    h +=   '<p class="qw-done-p" data-done-text>담당자가 곧 전화드릴게요.</p>';
    h +=   '<a class="qw-call" href="tel:1899-2488">📞 1899-2488 바로 전화</a>';
    h +=   '<button type="button" class="qw-again" data-again>다시 신청하기</button>';
    h += '</div>';

    h += '</div>'; /* /qw-body */
    h += '<div class="qw-foot"><button type="button" class="qw-back" data-back hidden>← 이전</button></div>';
    h += '<div class="qw-promise">무료 방문견적 · 24시간 상담 <a href="tel:1899-2488">1899-2488</a></div>';
    return h;
  }

  function init(root){
    if (root.getAttribute('data-qw-ready') === '1') return;
    root.setAttribute('data-qw-ready', '1');
    /* 2027-01-01 홈(/) 3/5·4/5 전용 정보 바·2열 지역 버튼 스타일은 홈 위저드에만 적용 */
    if (root.getAttribute('data-qw-source') === 'home_hero') root.setAttribute('data-qw-home', '1');
    root.innerHTML = template();

    var source = root.getAttribute('data-qw-source') || 'quote_wizard';
    var path = root.getAttribute('data-qw-path') || '/quote/';
    var defaultTag = root.getAttribute('data-default-tag') || '';

    var panes = [].slice.call(root.querySelectorAll('.qw-pane'));
    var stepNum = root.querySelector('[data-stepnum]');
    var prog = [].slice.call(root.querySelectorAll('.qw-prog i'));
    var backBtn = root.querySelector('[data-back]');
    var telEl = root.querySelector('[data-tel]');
    var telBox = root.querySelector('.qw-telbox');
    var consentEl = root.querySelector('[data-consent]');
    var agreeEl = root.querySelector('[data-agree]');
    var submitBtn = root.querySelector('[data-submit]');
    var websiteEl = root.querySelector('[data-website]');
    var titleEl = root.querySelector('.qw-cal-title');
    var daysEl = root.querySelector('.qw-days');
    var navBtns = [].slice.call(root.querySelectorAll('.qw-nav'));
    var doneTitle = root.querySelector('[data-done-title]');
    var doneText = root.querySelector('[data-done-text]');

    var now = new Date();
    var today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    var minView = new Date(today.getFullYear(), today.getMonth(), 1);
    var maxView = new Date(today.getFullYear(), today.getMonth() + 5, 1);
    var view = new Date(today.getFullYear(), today.getMonth(), 1);

    var state = { step: 1, type: '', date: '', dateLabel: '', from: '', to: '', busy: false };
    var BTN_TEXT = '무료 방문견적 신청';

    function errEl(key){ return root.querySelector('.qw-err[data-err="' + key + '"]'); }
    function showErr(key, on){ var e = errEl(key); if (e) e.classList.toggle('on', !!on); }
    function clearErrs(){ showErr('tel', false); showErr('consent', false); showErr('send', false); telEl.classList.remove('bad'); if (telBox) telBox.classList.remove('bad'); agreeEl.classList.remove('bad'); }

    function track(name, params){
      if (window.GSAnalytics && typeof window.GSAnalytics.track === 'function'){
        try { window.GSAnalytics.track(name, params || {}); } catch (e) {}
      }
    }
    /* 유입 꼬리표: data-default-tag 가 있으면(메타 광고 전용 랜딩 등) 현재 URL 에
       광고 파라미터가 있을 때만 analytics.js 꼬리표를 쓰고, 없으면 기본값을 쓴다. */
    var CAMPAIGN_KEYS = ['utm_source','utm_medium','utm_campaign','utm_term','utm_content','n_media','n_keyword','n_ad'];
    function hasUrlCampaign(){
      try {
        var sp = new URLSearchParams(location.search || '');
        for (var i = 0; i < CAMPAIGN_KEYS.length; i++){
          if (sp.get(CAMPAIGN_KEYS[i])) return true;
        }
      } catch (e) {}
      return false;
    }
    function srcTag(){
      var t = (window.GSAnalytics && typeof window.GSAnalytics.getSourceTag === 'function')
        ? window.GSAnalytics.getSourceTag() : '';
      if (defaultTag && !hasUrlCampaign()) return defaultTag;
      return t || defaultTag;
    }

    /* ---------- 단계 이동 ---------- */
    function show(step, noScroll){
      var prevStep = state.step;
      state.step = step;
      root.setAttribute('data-qw-step', String(step));
      var i;
      for (i = 0; i < panes.length; i++){
        panes[i].classList.toggle('on', panes[i].getAttribute('data-pane') === String(step));
      }
      var isDone = step === 'done';
      stepNum.textContent = isDone ? TOTAL : String(step);
      for (i = 0; i < prog.length; i++) prog[i].className = (isDone || i < step) ? 'on' : '';
      backBtn.hidden = isDone || step === 1;
      if (step === 2) renderCal();
      if (step === 4) fillFromChip();
      if (step === 5){ fillSummary(); }
      /* 2027-01-01 단계가 실제로 바뀔 때만 quote_step 이벤트(단계 번호) 전송 */
      if (String(prevStep) !== String(step)){
        track('quote_step', { step: isDone ? 'done' : step, total: TOTAL, from_step: String(prevStep), source: source });
      }
      if (isModal()){
        /* 2027-01-01 홈 팝업: 화면 고정 팝업 안에서 그 자리로 넘어간다 — 페이지 스크롤을 움직이지 않는다 */
        var box = closest(root, '.qwm-box');
        if (box) box.scrollTop = 0;
      } else if (!noScroll){
        snapIntoView();
      }
    }
    /* 2027-01-01 단계 전환 때 부드러운 스크롤을 걸지 않는다(다음 탭이 스크롤 취소로 씹힘).
       위저드 윗부분이 화면 위로 벗어났을 때만 즉시(애니메이션 없이) 맨 위로 맞춘다. */
    function snapIntoView(){
      try {
        var top = root.getBoundingClientRect().top;
        if (top >= 0) return;
        var y = Math.max(0, (window.pageYOffset || document.documentElement.scrollTop || 0) + top - 8);
        var de = document.documentElement;
        var prev = de.style.scrollBehavior;
        de.style.scrollBehavior = 'auto';
        window.scrollTo(0, y);
        de.style.scrollBehavior = prev;
      } catch (e) {}
    }
    function isModal(){ return root.getAttribute('data-qw-modal') === '1'; }

    function renderCal(){
      var y = view.getFullYear(), m = view.getMonth() + 1;
      titleEl.textContent = y + '년 ' + m + '월';
      var gds = goodList(y, m);
      var first = new Date(y, m - 1, 1).getDay();
      var days = new Date(y, m, 0).getDate();
      var html = '', d;
      for (d = 0; d < first; d++) html += '<span class="qw-day empty" aria-hidden="true"></span>';
      for (d = 1; d <= days; d++){
        var dt = new Date(y, m - 1, d);
        var iso = isoOf(y, m, d);
        var cls = 'qw-day';
        if (dt < today) cls += ' off';
        if (gds.indexOf(d) !== -1) cls += ' gd';
        if (iso === state.date) cls += ' sel';
        if (dt.getTime() === today.getTime()) cls += ' today';
        var off = dt < today ? ' disabled' : '';
        var aria = (gds.indexOf(d) !== -1 ? m + '월 ' + d + '일 손없는 날' : m + '월 ' + d + '일');
        html += '<button type="button" class="' + cls + '" data-date="' + iso + '"' + off + ' aria-label="' + aria + '">' + d + '</button>';
      }
      daysEl.innerHTML = html;
      navBtns[0].disabled = view.getTime() <= minView.getTime();
      navBtns[1].disabled = view.getTime() >= maxView.getTime();
    }

    /* 2027-01-01 4/5(도착) 화면이 3/5(출발)와 같아 보이지 않도록, 방금 고른 출발지를 제목 위에 표시 */
    function fillFromChip(){
      var el = root.querySelector('[data-from-chip]');
      if (el) el.textContent = '출발: ' + (state.from || '-') + ' ✓ → 도착 지역 선택';
    }

    function fillSummary(){
      var set = function(key, val){
        var el = root.querySelector('[data-sum="' + key + '"]');
        if (el) el.textContent = val;
      };
      set('type', state.type || '-');
      set('date', state.dateLabel || '-');
      set('route', (state.from || '-') + ' → ' + (state.to || '-'));
      /* 선택 표시 */
      [].slice.call(root.querySelectorAll('[data-type]')).forEach(function(b){
        b.classList.toggle('sel', b.getAttribute('data-type') === state.type);
      });
      [].slice.call(root.querySelectorAll('[data-from]')).forEach(function(b){
        b.classList.toggle('sel', b.getAttribute('data-from') === state.from);
      });
      [].slice.call(root.querySelectorAll('[data-to]')).forEach(function(b){
        b.classList.toggle('sel', b.getAttribute('data-to') === state.to);
      });
    }

    /* ---------- 연락처 입력 (2027-01-01: '010 -' 고정 + 8자리 4-4 포맷) ---------- */
    function formatTel8(v){
      var d = String(v || '').replace(/[^0-9]/g, '');
      /* 자동완성·붙여넣기로 010 이 앞에 붙어 들어온 경우 앞 010 제거 */
      if (d.slice(0, 3) === '010' && d.length >= 9 && d.length <= 11) d = d.slice(3);
      d = d.slice(0, 8);
      if (!d) return '';
      if (d.length <= 4) return d;
      return d.slice(0, 4) + '-' + d.slice(4, 8);
    }
    telEl.addEventListener('input', function(){
      telEl.value = formatTel8(telEl.value);
      telEl.classList.remove('bad'); if (telBox) telBox.classList.remove('bad'); showErr('tel', false);
    });
    consentEl.addEventListener('change', function(){
      agreeEl.classList.remove('bad'); showErr('consent', false);
    });

    /* ---------- 클릭 처리 ---------- */
    root.addEventListener('click', function(e){
      var el;
      if ((el = closest(e.target, '[data-qw-close]'))){
        if (typeof root.qwClose === 'function') root.qwClose();
        return;
      }
      if ((el = closest(e.target, '.qw-card'))){ state.type = el.getAttribute('data-type'); show(2); return; }
      if ((el = closest(e.target, '.qw-nav'))){
        var dir = parseInt(el.getAttribute('data-cal'), 10) || 0;
        var nv = new Date(view.getFullYear(), view.getMonth() + dir, 1);
        if (nv >= minView && nv <= maxView){ view = nv; renderCal(); }
        return;
      }
      if ((el = closest(e.target, '.qw-day'))){
        if (el.disabled || !el.getAttribute('data-date')) return;
        var parts = el.getAttribute('data-date').split('-');
        var yy = parseInt(parts[0], 10), mm = parseInt(parts[1], 10), dd = parseInt(parts[2], 10);
        var wd = new Date(yy, mm - 1, dd).getDay();
        state.date = el.getAttribute('data-date');
        state.dateLabel = yy + '년 ' + mm + '월 ' + dd + '일(' + WD[wd] + ')';
        show(3);
        return;
      }
      if ((el = closest(e.target, '[data-undecided]'))){
        state.date = '';
        state.dateLabel = '미정 · 상담 희망';
        show(3);
        return;
      }
      if ((el = closest(e.target, '[data-from]'))){ state.from = el.getAttribute('data-from'); state.to = ''; fillSummary(); show(4); return; }
      if ((el = closest(e.target, '[data-to]'))){ state.to = el.getAttribute('data-to'); show(5); return; }
      if ((el = closest(e.target, '[data-edit]'))){ show(1); return; }
      if ((el = closest(e.target, '[data-back], [data-backtop]'))){
        if (state.step > 1) show(state.step - 1);
        return;
      }
      if ((el = closest(e.target, '[data-submit]'))){ submit(); return; }
      if ((el = closest(e.target, '[data-again]'))){
        state.type = ''; state.date = ''; state.dateLabel = ''; state.from = ''; state.to = '';
        telEl.value = ''; consentEl.checked = false;
        clearErrs();
        view = new Date(today.getFullYear(), today.getMonth(), 1);
        show(1);
        return;
      }
      if ((el = closest(e.target, '.qw-agree'))){ setTimeout(function(){ if (consentEl.checked){ agreeEl.classList.remove('bad'); showErr('consent', false); } }, 0); }
    });

    /* ---------- 전송 ---------- */
    function submit(){
      if (state.busy) return;
      clearErrs();
      var digits8 = telEl.value.replace(/[^0-9]/g, '');
      var firstBad = null;
      if (!/^\d{8}$/.test(digits8)){ telEl.classList.add('bad'); if (telBox) telBox.classList.add('bad'); showErr('tel', true); firstBad = telEl; }
      if (!consentEl.checked){ agreeEl.classList.add('bad'); showErr('consent', true); if (!firstBad) firstBad = consentEl; }
      if (firstBad){ try { firstBad.focus({ preventScroll: true }); } catch (e) { try { firstBad.focus(); } catch (e2) {} } return; }

      if (!state.type || !state.from || !state.to){ show(1); return; }

      var tel = '010-' + digits8.slice(0, 4) + '-' + digits8.slice(4, 8);
      var tag = srcTag();
      var payload = {
        name: '[간편견적]',
        tel: tel,
        from: '[' + state.type + '] ' + state.from,
        to: state.to,
        date: '이사 예정일: ' + state.dateLabel + ' / 경로: ' + path + (tag ? ' / ' + tag : ''),
        website: websiteEl ? String(websiteEl.value || '') : ''
      };

      state.busy = true;
      submitBtn.disabled = true;
      submitBtn.innerHTML = '<span class="qw-spin" aria-hidden="true"></span>신청 중…';
      track('detail_quote_submit_attempt', { source: source, type: state.type, date_kind: state.date ? '확정' : '미정', from: state.from, to: state.to });

      if (!window.fetch || !window.JSON){
        state.busy = false; submitBtn.disabled = false; submitBtn.textContent = BTN_TEXT;
        showErr('send', true);
        return;
      }

      var ctrl = window.AbortController ? new AbortController() : null;
      var timer = ctrl ? setTimeout(function(){ try { ctrl.abort(); } catch (e) {} }, TIMEOUT_MS) : null;
      function doneMsg(dup){
        if (dup){
          doneTitle.textContent = '이미 접수되어 있어요!';
          doneText.textContent = '방금 전 같은 번호로 접수됐어요. 담당자가 곧 전화드릴게요.';
        } else {
          doneTitle.textContent = '신청 완료!';
          doneText.textContent = '담당자가 곧 전화드릴게요. 급하시면 1899-2488로 바로 전화 주세요.';
        }
      }
      function fail(reason){
        state.busy = false;
        submitBtn.disabled = false;
        submitBtn.textContent = BTN_TEXT;
        showErr('send', true);
        track('detail_quote_submit_error', { source: source, type: state.type, reason: reason || 'error' });
      }

      fetch(CALLBACK_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(payload),
        redirect: 'follow',
        signal: ctrl ? ctrl.signal : undefined
      }).then(function(res){
        if (timer) clearTimeout(timer);
        if (!res || !res.ok){ fail('http_' + (res ? res.status : 'error')); return null; }
        return res.json().then(function(data){
          if (data && data.ok === true){
            state.busy = false;
            submitBtn.disabled = false;
            submitBtn.textContent = BTN_TEXT;
            var isDup = !!(data && data.duplicate);
            track('detail_quote_submit_success', { source: source, type: state.type, sms_sent: !!(data && data.smsSent), duplicate: isDup });
            doneMsg(isDup);
            show('done');
          } else {
            fail((data && data.error) ? String(data.error).toLowerCase() : 'rejected');
          }
        }, function(){ fail('bad_json'); });
      }).catch(function(err){
        if (timer) clearTimeout(timer);
        fail((err && err.name === 'AbortError') ? 'timeout' : 'network');
      });
    }

    /* 2027-01-01 외부 버튼(홈 data-quote 등)에서 위저드를 열 때:
       이미 2/5~5/5 를 진행 중이면 그 단계를 그대로 둔다(1/5로 되돌리지 않음). 완료 화면도 그대로 둔다. */
    root.qwOpen = function(){
      if (state.step === 1 || !state.step) show(1, true);
      root.classList.remove('qw-flash');
      void root.offsetWidth;
      root.classList.add('qw-flash');
      setTimeout(function(){ root.classList.remove('qw-flash'); }, 1100);
      /* 1/5 에서만 첫 선택지(이사 종류 카드)에 포커스 */
      if (state.step === 1){
        var first = root.querySelector('.qw-pane.on .qw-card');
        if (first){ try { first.focus({ preventScroll: true }); } catch (e) {} }
      }
    };

    /* 2027-01-01 홈 첫 화면 4칸 카드에서 이사종류를 미리 고른 채로 위저드를 열 때(→ 2단계 날짜부터)
       TYPES 에 없는 값이면 1단계부터 연다. */
    root.qwStart = function(typeVal){
      var known = false, i;
      for (i = 0; i < TYPES.length; i++){ if (TYPES[i].v === typeVal) known = true; }
      if (known){
        state.type = typeVal;
        var cards = root.querySelectorAll('[data-type]');
        for (i = 0; i < cards.length; i++){
          cards[i].classList.toggle('sel', cards[i].getAttribute('data-type') === typeVal);
        }
        show(2, true);
      } else {
        show(1, true);
      }
      root.classList.remove('qw-flash');
      void root.offsetWidth;
      root.classList.add('qw-flash');
      setTimeout(function(){ root.classList.remove('qw-flash'); }, 1100);
      var first = root.querySelector('.qw-pane.on .qw-day:not([disabled])') || root.querySelector('.qw-pane.on button:not([disabled])');
      if (first){ try { first.focus({ preventScroll: true }); } catch (e) {} }
    };

    show(1);
  }

  function boot(){
    var roots = document.querySelectorAll('[data-qw]');
    for (var i = 0; i < roots.length; i++) init(roots[i]);
  }
  if (document.readyState === 'loading'){
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
