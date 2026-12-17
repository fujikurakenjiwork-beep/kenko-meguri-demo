(function(){
  'use strict';
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var root = document.documentElement;

  /* ローディング：文字分解 → 1.2秒以内に必ず開ける */
  var split = document.querySelector('.js-split');
  if (split) {
    var t = split.textContent.trim(); split.textContent = '';
    t.split('').forEach(function(ch, i){ var s=document.createElement('span'); s.textContent=ch; s.style.setProperty('--i', i); split.appendChild(s); });
  }
  var loading = document.getElementById('loading');
  function openSite(){ if(loading) loading.classList.add('is-done'); root.classList.add('is-ready'); }
  var intro = document.getElementById('intro');
  if (intro && root.classList.contains('has-intro')) runIntro();
  else {
    if (intro) intro.remove();
    if (!loading || reduce) openSite(); else setTimeout(openSite, 1100);
    setTimeout(openSite, 1200); /* 保険 */
  }

  /* オープニング映像：入口の1回だけ。<head> で読み込み始めた動画（window.__introVideo）が
     そろってから再生するので途中で止まらない。読み込みが遅い・再生できないときは待たせずにサイトを開く */
  function runIntro(){
    var v = intro.querySelector('video'), done = false, url = null;
    try { sessionStorage.setItem('kk-intro-seen', '1'); } catch(e) {}
    var line = intro.querySelector('.intro-wait'), pct = intro.querySelector('.intro-pct');
    function finish(){
      if (done) return; done = true;
      clearInterval(watch);
      intro.classList.add('is-leaving');
      setTimeout(openSite, 450);
      setTimeout(function(){ intro.remove(); root.classList.remove('has-intro'); if (url) URL.revokeObjectURL(url); }, 1500);
    }
    /* 読み込みの進み具合を線と％で見せる。読み込みが進んでいる間は待ち、
       5秒間まったく進まない・全体で25秒を超えたときだけ、あきらめてサイトを開く */
    var t0 = Date.now();
    /* 別タブで開かれた場合はブラウザが再生を保留するので、画面に出た時点から数え直す */
    document.addEventListener('visibilitychange', function(){ if (!document.hidden && !done){ t0 = Date.now(); window.__introTick = Math.max(window.__introTick || 0, t0); } });
    var watch = setInterval(function(){
      if (document.hidden) return;
      var p = Math.min(1, window.__introProg || 0);
      if (line) line.style.setProperty('--p', Math.max(.02, p).toFixed(3));
      if (pct) pct.textContent = '読み込み中 ' + Math.round(p * 100) + '%';
      if (Date.now() - (window.__introTick || t0) > 5000 || Date.now() - t0 > 25000) finish();
    }, 200);
    v.addEventListener('playing', function(){
      clearInterval(watch); intro.classList.add('is-playing');
      setTimeout(finish, 8000); /* 保険（映像は約5秒） */
    }, {once:true});
    v.addEventListener('ended', finish);
    v.addEventListener('error', finish);
    intro.querySelector('.intro-skip').addEventListener('click', finish);
    document.addEventListener('keydown', function(e){ if (e.key === 'Escape') finish(); });
    (window.__introVideo || Promise.reject()).then(function(blob){
      if (done) return;
      url = URL.createObjectURL(blob); v.src = url;
      var p = v.play(); if (p && p.catch) p.catch(finish);
    }).catch(finish);
  }

  /* IntersectionObserver 1本で reveal / stagger / count-up を束ねる */
  var io = new IntersectionObserver(function(entries){
    entries.forEach(function(e){
      if(!e.isIntersecting) return;
      e.target.classList.add('is-in');
      if (e.target.classList.contains('js-count-up')) countUp(e.target);
      io.unobserve(e.target);
    });
  }, {rootMargin:'0px 0px -8% 0px', threshold:.12});
  document.querySelectorAll('.reveal,.stagger,.js-count-up').forEach(function(el){ io.observe(el); });

  function fmt(n, dec){ return n.toFixed(dec).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
  function countUp(el){
    var to = parseFloat(el.dataset.to||'0'), dur = 1600, start=null, dec = (String(el.dataset.to).split('.')[1]||'').length;
    if (reduce){ el.textContent = fmt(to, dec); return; }
    function step(ts){ if(!start) start=ts; var p=Math.min((ts-start)/dur,1); var e=1-Math.pow(1-p,3);
      el.textContent = fmt(to*e, dec); if(p<1) requestAnimationFrame(step); }
    requestAnimationFrame(step);
  }

  /* モバイルメニュー */
  var menuBtn = document.querySelector('.js-menu');
  function setMenu(open){
    document.body.classList.toggle('menu-open', open);
    if (menuBtn){ menuBtn.setAttribute('aria-expanded', open); menuBtn.setAttribute('aria-label', open ? 'メニューを閉じる' : 'メニューを開く'); }
  }
  if (menuBtn) menuBtn.addEventListener('click', function(){ setMenu(!document.body.classList.contains('menu-open')); });
  document.addEventListener('keydown', function(e){ if(e.key === 'Escape') setMenu(false); });

  /* SNS：URL未設定（準備中）のリンクは押してもページ先頭へ飛ばさない */
  document.querySelectorAll('a[data-sns-pending]').forEach(function(a){ a.addEventListener('click', function(ev){ ev.preventDefault(); }); });

  /* 計測：GA4 などを入れたときだけ dataLayer に送る（未導入なら何もしない）。
     個人情報（名前・メール・電話・相談内容）は送らない。送るのはイベント名と、問い合わせの種別などの区分だけ */
  function track(name, params){ if (window.dataLayer && window.dataLayer.push) window.dataLayer.push(Object.assign({event: name}, params || {})); }

  /* 問い合わせボタン：data-inquiry の種別をフォームにあらかじめ選ぶ。
     ほかのページや SNS からは index.html?inquiry=document#contact のように種別を渡せる */
  var typeSelect = document.getElementById('f-type');
  function presetInquiry(v){
    if (!typeSelect || !v) return;
    if ([].some.call(typeSelect.options, function(o){ return o.value === v; })) typeSelect.value = v;
  }
  try { presetInquiry(new URLSearchParams(location.search).get('inquiry')); } catch(e) {}
  document.querySelectorAll('a[data-inquiry]').forEach(function(a){ a.addEventListener('click', function(){
    presetInquiry(a.dataset.inquiry); track('cta_click', {inquiry_type: a.dataset.inquiry});
  }); });

  /* アンカー：固定ヘッダー分ずらす＋メニューを閉じる */
  document.querySelectorAll('a[href^="#"]:not([data-sns-pending])').forEach(function(a){ a.addEventListener('click', function(ev){
    var id=a.getAttribute('href'); if(id.length<2) return; var el=document.querySelector(id); if(!el) return;
    ev.preventDefault(); setMenu(false);
    var y=el.getBoundingClientRect().top+scrollY-(id==='#top'?0:64); scrollTo({top:y, behavior: reduce?'auto':'smooth'}); }); });

  /* スマホ固定CTA：KVを過ぎたら出し、問い合わせ欄では隠す */
  var cta = document.querySelector('.cta-fixed'), kv = document.querySelector('.kv'), contact = document.getElementById('contact');
  if (cta && kv && contact) {
    var vis = {kv:true, contact:false};
    var o2 = new IntersectionObserver(function(es){
      es.forEach(function(e){ if(e.target===kv) vis.kv=e.isIntersecting; if(e.target===contact) vis.contact=e.isIntersecting; });
      cta.classList.toggle('is-show', !vis.kv && !vis.contact);
    }, {threshold:0});
    o2.observe(kv); o2.observe(contact);
  }

  /* 文字マーキー：2段・左右逆向き。ホバーしても止めない（:hover で一時停止する指定は置かない）。
     画面幅より長くなるまで文言を繰り返し、同じものをもう1組つなげて継ぎ目なく流す。速度は data-speed（px/秒） */
  var mqRows = [].slice.call(document.querySelectorAll('.js-marquee'));
  function buildMarquee(row){
    var track = row.querySelector('.mq-track'); if (!track) return;
    if (!row._src) row._src = track.querySelector('.mq-group').innerHTML;
    track.innerHTML = '<div class="mq-group">' + row._src + '</div>';
    var group = track.firstChild, guard = 0;
    while (group.scrollWidth < window.innerWidth * 1.15 && guard++ < 24) group.insertAdjacentHTML('beforeend', row._src);
    track.appendChild(group.cloneNode(true));
    var speed = parseFloat(row.dataset.speed || '40');
    track.style.setProperty('--mq-dur', (group.scrollWidth / speed).toFixed(1) + 's');
    if (row.hasAttribute('data-reverse')) track.classList.add('is-reverse');
  }
  if (mqRows.length) {
    mqRows.forEach(buildMarquee);
    var mqW = window.innerWidth, mqTimer;
    window.addEventListener('resize', function(){
      clearTimeout(mqTimer);
      mqTimer = setTimeout(function(){ if (Math.abs(window.innerWidth - mqW) > 40){ mqW = window.innerWidth; mqRows.forEach(buildMarquee); } }, 200);
    });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function(){ mqRows.forEach(buildMarquee); });
  }

  /* 奥行き：data-depth の要素を、画面中央との距離に比例してずらす（＋で奥＝ゆっくり、−で手前＝速く）。
     transform を使うアニメーションと干渉しないよう、独立した translate プロパティで動かす */
  var depthEls = [].slice.call(document.querySelectorAll('[data-depth]'));
  if (depthEls.length && !reduce) {
    var bases = [], dTick = false;
    var measure = function(){
      bases = depthEls.map(function(el){ el.style.translate = '0 0'; var r = el.getBoundingClientRect(); return r.top + window.scrollY + r.height / 2; });
    };
    var paint = function(){
      dTick = false; var c = window.scrollY + window.innerHeight / 2;
      depthEls.forEach(function(el, i){ el.style.translate = '0 ' + ((c - bases[i]) * parseFloat(el.dataset.depth)).toFixed(1) + 'px'; });
    };
    measure(); paint();
    window.addEventListener('scroll', function(){ if (!dTick){ dTick = true; requestAnimationFrame(paint); } }, {passive:true});
    window.addEventListener('resize', function(){ measure(); paint(); });
    window.addEventListener('load', function(){ measure(); paint(); });
  }

  /* 15秒動画：見えている間だけ再生（音声なし・ループ）。タップで一時停止／再開。動きを減らす設定では自動再生しない */
  var reels = document.querySelectorAll('.js-reel');
  if (reels.length) {
    reels.forEach(function(v){
      v.muted = true;
      v.addEventListener('click', function(){ v.dataset.user = v.paused ? 'play' : 'pause'; if (v.paused) v.play(); else v.pause(); });
      v.addEventListener('play', function(){ v.closest('.reel').classList.add('is-playing'); });
      v.addEventListener('pause', function(){ v.closest('.reel').classList.remove('is-playing'); });
    });
    if (reduce) {
      reels.forEach(function(v){ v.controls = true; });
    } else {
      var o3 = new IntersectionObserver(function(es){
        es.forEach(function(e){
          var v = e.target;
          if (e.isIntersecting && v.dataset.user !== 'pause') { var p = v.play(); if (p && p.catch) p.catch(function(){ v.controls = true; }); }
          else if (!e.isIntersecting) v.pause();
        });
      }, {threshold:.35});
      reels.forEach(function(v){ o3.observe(v); });
    }
  }

  /* CM（FV直下）：ループ再生。オープニング映像が終わってから読み込み始め（回線の取り合いを避ける）、
     画面に入ったら再生・外れたら一時停止。最初は消音（ブラウザが音声付き自動再生を止めるため）、ボタンで音声オン／オフ */
  var cm = document.querySelector('.js-cm');
  if (cm) {
    var cmFrame = cm.closest('.cm-frame'), cmBtn = cmFrame.querySelector('.js-cm-sound'), cmText = cmBtn.querySelector('.cm-sound-text');
    var cmLoaded = false, cmVisible = false, cmTier = 2, cmStall = null, cmMbps = 0, cmBuffering = false;
    var cmLoadText = cmFrame.querySelector('.cm-loading-text');
    var cmSrc = [0, 1, 2].map(function(i){ return cm.getAttribute('data-src-' + i); });

    /* 画質の選び方（0=360p / 1=540p / 2=720p）
       ① 画面幅：768px未満は 540p、それ以上は 720p
       ② 回線：オープニング映像の読み込み速度（Mbps）とブラウザの回線情報で下げる（1.5Mbps未満→360p、3Mbps未満→540p まで）
       ③ このタブで一度軽い画質に落ちていたら、それより上げない */
    var pickTier = function(){
      var t = window.innerWidth < 768 ? 1 : 2, c = navigator.connection || {}, ss = window.sessionStorage;
      var mbps = window.__netMbps;
      try { if (mbps) ss.setItem('kk-net-mbps', mbps.toFixed(2)); else mbps = parseFloat(ss.getItem('kk-net-mbps')) || 0; } catch(e) {}
      if (!mbps && typeof c.downlink === 'number' && c.downlink > 0) mbps = c.downlink;
      cmMbps = mbps || 0;
      if (c.saveData || /2g|3g/.test(c.effectiveType || '')) t = 0;
      else if (mbps) { if (mbps < 1.5) t = 0; else if (mbps < 3) t = Math.min(t, 1); }
      try { var saved = ss.getItem('kk-cm-tier'); if (saved !== null) t = Math.min(t, +saved); } catch(e) {}
      return t;
    };
    var setLoading = function(on){ cmFrame.classList.toggle('is-loading', on); };
    /* いちばん軽い画質でも止まるほど遅い回線：止まりながら流すより、いったん全部読み込んでから途切れずに流す */
    var bufferAll = function(){
      if (cmBuffering) return; cmBuffering = true;
      var at = cm.currentTime;
      cm.pause(); cm.removeAttribute('src'); cm.load(); /* 再生側の読み込みを止めて、回線を全部こちらに回す（その間は静止画） */
      setLoading(true);
      fetch(cmSrc[0]).then(function(r){
        if (!r.ok) throw new Error(r.status);
        var total = +r.headers.get('content-length') || 0;
        if (!r.body || !r.body.getReader || !total) return r.blob();
        var rd = r.body.getReader(), parts = [], got = 0;
        return (function pump(){ return rd.read().then(function(x){
          if (x.done) return new Blob(parts, {type:'video/mp4'});
          parts.push(x.value); got += x.value.length;
          cmLoadText.textContent = '読み込み中 ' + Math.round(got / total * 100) + '%';
          return pump();
        }); })();
      }).then(function(blob){
        cmTier = 0; cm.src = URL.createObjectURL(blob);
        cm.addEventListener('loadedmetadata', function(){ try { if (at > 0) cm.currentTime = at; } catch(e) {} }, {once:true});
        cmBuffering = false; cmLoadText.textContent = '読み込み中';
        if (cmVisible) cmPlay(); else setLoading(false);
      }).catch(function(){ cmBuffering = false; cmLoadText.textContent = '読み込み中'; setLoading(false); });
    };
    /* 再生が止まって読み込み待ちが続いたら、1段軽い画質へ（続きの位置から）。いちばん軽い画質でも止まるなら全部読み込む */
    var armStall = function(ms){
      clearTimeout(cmStall);
      cmStall = setTimeout(function(){
        if (!cmVisible || cm.readyState >= 3) return;
        if (cmTier === 0) { if (cm.src.indexOf('blob:') !== 0) bufferAll(); return; }
        var at = cm.currentTime;
        cmTier--; try { sessionStorage.setItem('kk-cm-tier', cmTier); } catch(e) {}
        cm.src = cmSrc[cmTier];
        cm.addEventListener('loadedmetadata', function(){ try { if (at > 0) cm.currentTime = at; } catch(e) {} }, {once:true});
        cmPlay(); armStall(4000);
      }, ms);
    };
    var cmLoad = function(){
      if (cmLoaded) return; cmLoaded = true;
      cm.src = cmSrc[cmTier];
    };
    var setSound = function(on){
      cm.muted = !on;
      cmFrame.classList.toggle('is-sound', on);
      cmBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
      cmBtn.setAttribute('aria-label', on ? '音声をオフにする' : '音声をオンにする');
      cmText.textContent = on ? '音声オフ' : '音声オン';
    };
    var cmPlay = function(){
      if (cmBuffering) { setLoading(true); return; }
      /* 最初から 0.6Mbps 未満とわかっている回線では、はじめから全部読み込んでから流す */
      if (cmTier === 0 && cmMbps && cmMbps < .6 && cm.src.indexOf('blob:') !== 0) { bufferAll(); return; }
      if (cm.readyState < 3) { setLoading(true); armStall(4000); }
      var p = cm.play();
      if (p && p.catch) p.catch(function(){ if (!cm.muted){ setSound(false); cm.play().catch(function(){}); } });
    };
    cmBtn.addEventListener('click', function(){ cmLoad(); setSound(cm.muted); cmPlay(); });
    cm.addEventListener('playing', function(){ clearTimeout(cmStall); setLoading(false); cmFrame.classList.add('is-playing'); });
    /* 途中で止まったら：2.5秒続けば軽い画質へ。12秒以内に2回止まったら、待たずにすぐ軽い画質へ */
    var lastWait = 0;
    cm.addEventListener('waiting', function(){
      if (cm.paused) return;
      var now = Date.now();
      setLoading(true); armStall(now - lastWait < 12000 ? 700 : 2500);
      lastWait = now;
    });
    cm.addEventListener('emptied', function(){ lastWait = 0; });
    cm.addEventListener('pause', function(){ clearTimeout(cmStall); if (!cmBuffering) setLoading(false); cmFrame.classList.remove('is-playing'); });
    var cmStart = function(){
      cmTier = pickTier();
      cm.poster = cmTier < 2 ? cm.dataset.posterSm : cm.dataset.posterLg;
      cmFrame.dataset.tier = ['360p', '540p', '720p'][cmTier];
      new IntersectionObserver(function(es){
        es.forEach(function(e){
          cmVisible = e.isIntersecting;
          if (cmVisible) { cmLoad(); if (!reduce || !cm.muted) cmPlay(); }
          else cm.pause();
        });
      }, {threshold:.3}).observe(cm);
    };
    if (root.classList.contains('is-ready')) cmStart();
    else {
      var cmMo = new MutationObserver(function(){ if (root.classList.contains('is-ready')) { cmMo.disconnect(); cmStart(); } });
      cmMo.observe(root, {attributes:true, attributeFilter:['class']});
    }
  }

  /* フォーム：バリデーション → 送信 → 成功したときだけ thanks.html へ。
     data-endpoint が空のあいだはデモとして送信せずに thanks.html へ移る（要差替） */
  var form = document.querySelector('.js-form');
  if (form) {
    var openedAt = Date.now(), started = false;
    var status = form.querySelector('.form-status'), submitBtn = form.querySelector('button[type=submit]');
    form.addEventListener('input', function(){ if (!started){ started = true; track('contact_form_start'); } });
    form.addEventListener('submit', function(ev){
      ev.preventDefault();
      var ok = true;
      function check(input, msg){
        var field = input.closest('.field'), err = field.querySelector('.err'), bad = msg !== '';
        field.classList.toggle('is-error', bad); if (err) err.textContent = msg;
        input.setAttribute('aria-invalid', bad); if (bad && ok){ ok=false; input.focus(); }
      }
      var type = form.querySelector('#f-type'), name = form.querySelector('#f-name'), email = form.querySelector('#f-email'),
          tel = form.querySelector('#f-tel'), agree = form.querySelector('#f-agree');
      check(type, type.value ? '' : 'お問い合わせの種別を選んでください');
      check(name, name.value.trim() ? '' : 'お名前を入力してください');
      check(email, !email.value.trim() ? 'メールアドレスを入力してください' : (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value.trim()) ? '' : 'メールアドレスの形式を確認してください'));
      check(tel, !tel.value.trim() || /^[0-9０-９\-－()（）+＋\s]{10,}$/.test(tel.value.trim()) ? '' : '電話番号の形式を確認してください');
      check(agree, agree.checked ? '' : 'プライバシーポリシーへの同意が必要です');
      if (!ok) return;

      /* 迷惑送信：ハニーポットに入力がある、または開いて3秒以内の送信は、送ったように見せて何もしない */
      if (form.querySelector('#f-website').value || Date.now() - openedAt < 3000) { location.href = 'thanks.html'; return; }

      var endpoint = form.dataset.endpoint, inquiry = type.value;
      var done = function(){ track('contact_form_submit', {inquiry_type: inquiry}); location.href = 'thanks.html'; };
      if (!endpoint) { done(); return; }
      status.textContent = ''; submitBtn.disabled = true;
      fetch(endpoint, {method: 'POST', body: new FormData(form), headers: {'Accept': 'application/json'}})
        .then(function(r){ if (!r.ok) throw new Error(r.status); done(); })
        .catch(function(){
          submitBtn.disabled = false;
          status.textContent = '送信できませんでした。時間をおいて、もう一度お試しください。';
        });
    });
  }
})();
