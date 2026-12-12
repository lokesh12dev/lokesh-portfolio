/* M. Lokesh — behaviour layer (loader, lenis, nav, menu, about, work, contact) */
(function () {
  var root = document.documentElement;
  var DL = (window.DL = window.DL || {});
  DL.progress = 0; DL.loadingComplete = false;
  DL.activeSection = 'home'; DL.activeProject = 0;
  var completeCbs = [];
  DL.onLoadingComplete = function (cb) { DL.loadingComplete ? cb() : completeCbs.push(cb); };
  DL.setProgress = function (p) { if (p > DL.progress) DL.progress = Math.min(100, p); };
  DL.setSection = function (id) { DL.activeSection = id; applyNav(); };
  DL.setProject = function (i) { DL.activeProject = i; if (DL.sceneSetProject) DL.sceneSetProject(i); };

  /* ---------------- Lenis smooth scroll ---------------- */
  var lenis = null;
  if (window.Lenis) {
    lenis = new window.Lenis({ lerp: 0.036, smoothWheel: true });
    DL.lenis = lenis;
    if (window.gsap && window.ScrollTrigger) {
      gsap.registerPlugin(ScrollTrigger);
      lenis.on('scroll', ScrollTrigger.update);
      gsap.ticker.add(function (t) { lenis.raf(t * 1000); });
      gsap.ticker.lagSmoothing(0);
    } else {
      var rafL = function (t) { lenis.raf(t); requestAnimationFrame(rafL); };
      requestAnimationFrame(rafL);
    }
  }
  function scrollToTarget(target, opts) {
    opts = opts || {};
    if (lenis) lenis.scrollTo(target, opts);
    else if (typeof target === 'string' && target.charAt(0) === '#') {
      var el = document.querySelector(target); if (el) el.scrollIntoView({ behavior: opts.immediate ? 'auto' : 'smooth' });
    } else if (typeof target === 'number') window.scrollTo({ top: target, behavior: opts.immediate ? 'auto' : 'smooth' });
  }
  DL.scrollToTarget = scrollToTarget;

  /* ---------------- Loader ---------------- */
  var loaderEl = document.querySelector('[data-js-loader]');
  var progressEl = document.querySelector('.Loader_progress__W2EjX');
  var nameEl = document.querySelector('.Loader_name__bvx0J');
  var disp = 0, lastFloor = 0, finished = false, loadTimer = null;
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function heroIn() {
    var desktop = window.matchMedia('(min-width: 992px)').matches;
    var top = document.querySelector('.Home_titlePartTop__rermg');
    var jobs = document.querySelector('.Home_jobs___UbWN');
    var bot = document.querySelector('.Home_titlePartBottom__fZQxr');
    function show(el, delay, dur) {
      if (!el) return;
      el.style.transition = 'opacity ' + dur + 's ease ' + delay + 's, transform ' + dur + 's ease ' + delay + 's';
      el.style.opacity = '1'; el.style.transform = 'none';
    }
    show(top, 0.28, 0.3);
    show(jobs, desktop ? 0.05 : 0.82, 0.35);
    show(bot, 0.59, 0.3);
  }
  function finishLoad() {
    if (finished) return; finished = true;
    if (loadTimer) { clearInterval(loadTimer); loadTimer = null; }
    DL.loadingComplete = true;
    root.style.setProperty('--line-bg', '#ffffff00');
    var t0 = performance.now(), DUR = 1500;
    (function step(now) {
      var p = Math.min(1, (now - t0) / DUR);
      var e = 1 - Math.pow(1 - p, 3); /* easeOut-ish */
      root.style.setProperty('--clip-scale', String(1 - e));
      if (p < 1) requestAnimationFrame(step);
      else {
        completeCbs.forEach(function (cb) { try { cb(); } catch (e) {} }); completeCbs = [];
        heroIn();
        if (loaderEl) loaderEl.style.display = 'none';
        root.style.setProperty('--initialOverflow', 'visible');
      }
    })(t0);
    if (nameEl) { nameEl.style.transition = 'opacity .6s ease .3s, transform .6s ease .3s'; nameEl.style.opacity = '0'; nameEl.style.transform = 'translateY(25px)'; }
    if (progressEl) { progressEl.style.transition = 'opacity .6s ease .3s, transform .6s ease .3s'; progressEl.style.opacity = '0'; progressEl.style.transform = 'translateY(-25px)'; }
  }
  if (loaderEl) {
    loadTimer = setInterval(function () {
      if (finished) return;
      var target = DL.progress;
      var fl = Math.floor(target);
      if (fl > lastFloor) lastFloor = fl;
      var goal = (target >= 100 && disp < 5) ? 100 : Math.max(fl, lastFloor);
      if (disp < goal) {
        disp += 1;
        if (progressEl) progressEl.textContent = disp;
        if (disp < 100) root.style.setProperty('--border-width', (disp + 1) + '%');
      }
      if (disp >= 100) finishLoad();
    }, 10);
    setTimeout(function () { DL.setProgress(100); }, 20000); /* safety */
  } else { finished = true; DL.loadingComplete = true; heroIn(); }

  /* ---------------- Nav active state (scrollspy) ---------------- */
  function applyNav() {
    var links = document.querySelectorAll('.linkMenuList li');
    var ids = ['home', 'about', 'work'];
    links.forEach(function (li, i) { li.classList.toggle('linkActive', DL.activeSection === ids[i]); });
    var mlinks = document.querySelectorAll('.menuMobile li');
    mlinks.forEach(function (li, i) { li.classList.toggle('linkActive', DL.activeSection === ids[i]); });
  }
  var spy = new IntersectionObserver(function (entries) {
    entries.forEach(function (en) { if (en.isIntersecting) DL.setSection(en.target.id); });
  }, { rootMargin: '-45% 0px -45% 0px', threshold: 0.01 });
  ['home', 'about', 'work', 'contact'].forEach(function (id) {
    var el = document.getElementById(id); if (el) spy.observe(el);
  });
  applyNav();

  /* ---------------- Mobile menu ---------------- */
  var scope = document.querySelector('.scope');
  var menuMobile = document.querySelector('.menuMobile');
  var menuLis = menuMobile ? Array.prototype.slice.call(menuMobile.querySelectorAll('li')) : [];
  var menuOpen = false;
  var burgerPaths = document.querySelectorAll('.hamburgerMenu svg path');
  var BURGER = [
    { closed: 'M 2 2.5 L 20 2.5', open: 'M 3 16.5 L 17 2.5' },
    { closed: 'M 2 9.423 L 20 9.423', open: 'M 2 9.423 L 20 9.423' },
    { closed: 'M 2 16.346 L 20 16.346', open: 'M 3 2.5 L 17 16.346' }
  ];
  function morphBurger(open) {
    var t0 = performance.now(), DUR = 300;
    var from = BURGER.map(function (b) { return (open ? b.closed : b.open).match(/-?[\d.]+/g).map(Number); });
    var to = BURGER.map(function (b) { return (open ? b.open : b.closed).match(/-?[\d.]+/g).map(Number); });
    (function step(now) {
      var p = Math.min(1, (now - t0) / DUR), e = 1 - Math.pow(1 - p, 3);
      burgerPaths.forEach(function (path, i) {
        var nums = from[i].map(function (v, k) { return v + (to[i][k] - v) * e; });
        var t = BURGER[0].closed;
        path.setAttribute('d', 'M first CURSOR'.slice(0, 0) + formatPath(BURGER[i].closed, nums));
        path.style.opacity = (i === 1) ? String(open ? 1 - Math.min(1, p * 3) : Math.min(1, p * 3)) : '';
      });
      if (p < 1) requestAnimationFrame(step);
    })(t0);
    function formatPath(tpl, nums) {
      var i = 0;
      return tpl.replace(/-?[\d.]+/g, function () { return nums[i++].toFixed(3); });
    }
  }
  function setMenu(open) {
    menuOpen = open;
    morphBurger(open);
    if (scope) { if (open) scope.removeAttribute('inert'); else scope.setAttribute('inert', ''); }
    if (menuMobile) {
      menuMobile.style.transition = 'transform .2s cubic-bezier(.08,.65,.53,.96), opacity .2s cubic-bezier(.08,.65,.53,.96)';
      menuMobile.style.transform = open ? 'translateY(0%)' : 'translateY(-100%)';
      menuMobile.style.opacity = open ? '1' : '0';
      menuLis.forEach(function (li, i) {
        var idx = open ? i : (menuLis.length - 1 - i);
        li.style.transition = 'transform .25s ease ' + (idx * 0.05) + 's, opacity .25s ease ' + (idx * 0.05) + 's, filter .25s ease ' + (idx * 0.05) + 's';
        li.style.transform = open ? 'scale(1)' : 'scale(0.5)';
        li.style.opacity = open ? '1' : '0';
        li.style.filter = open ? 'blur(0px)' : 'blur(10px)';
      });
    }
  }
  DL.closeMenu = function () { if (menuOpen) setMenu(false); };
  var burgerEl = document.querySelector('.hamburgerMenu');
  if (burgerEl) burgerEl.addEventListener('click', function () { setMenu(!menuOpen); });

  /* ---------------- Logo / nav / CTA clicks ---------------- */
  document.querySelectorAll('.logoWrapper').forEach(function (a) {
    a.addEventListener('click', function (e) { e.preventDefault(); DL.closeMenu(); scrollToTarget(0); });
  });
  document.querySelectorAll('.linkMenuList a, .menuMobile li a').forEach(function (a) {
    a.addEventListener('click', function (e) {
      e.preventDefault(); DL.closeMenu();
      scrollToTarget(a.getAttribute('href'));
    });
  });
  document.querySelectorAll('a[class*="ProjectCTA_"]').forEach(function (a) {
    a.addEventListener('click', function (e) {
      e.preventDefault(); DL.closeMenu();
      var target = document.getElementById('contact');
      if (target) { scrollToTarget(target, { immediate: true, force: true }); target.focus({ preventScroll: true }); }
    });
  });

  /* Language buttons: single-language build (EN only, ES removed) — static button */

  /* ---------------- Scroll-top button + scroll indicator ---------------- */
  var scrollTopBtn = document.querySelector('.scroll-top');
  var scrollInd = document.querySelector('.Home_scrollIndicator__fDaqz');
  if (scrollTopBtn) scrollTopBtn.style.transition = 'opacity .5s ease, transform .5s ease';
  var scrollTicking = false;
  function onScrollState() {
    if (scrollTicking) return;
    scrollTicking = true;
    requestAnimationFrame(function () {
      scrollTicking = false;
      var y = window.scrollY || document.documentElement.scrollTop;
      var prog = 0;
      if (lenis) prog = lenis.progress || 0;
      else { var max = document.documentElement.scrollHeight - innerHeight; prog = max > 0 ? y / max : 0; }
      if (scrollTopBtn) {
        var show = prog > 0.05 && y > 0;
        scrollTopBtn.style.opacity = show ? '1' : '0';
        scrollTopBtn.style.transform = show ? 'translateY(0px)' : 'translateY(144px)';
      }
      if (scrollInd) {
        if (y > 42) scrollInd.classList.add('Home_scrollIndicatorHidden__435fp');
        else if (y <= 0.05 * innerHeight) scrollInd.classList.remove('Home_scrollIndicatorHidden__435fp');
      }
    });
  }
  if (lenis) lenis.on('scroll', onScrollState);
  window.addEventListener('scroll', onScrollState, { passive: true });
  if (scrollTopBtn) scrollTopBtn.addEventListener('click', function () { scrollToTarget(0); });

  /* ---------------- About: names, intro lines, content scale ---------------- */
  var nameIO = new IntersectionObserver(function (entries) {
    entries.forEach(function (en) {
      if (!en.isIntersecting) return;
      var el = en.target, delay = el.dataset.delay || '0';
      el.style.transition = 'opacity .5s ease ' + delay + 's, transform .5s ease ' + delay + 's, filter .5s ease ' + delay + 's';
      el.style.filter = 'blur(0px)'; el.style.opacity = '1'; el.style.transform = 'none';
      nameIO.unobserve(el);
    });
  }, { threshold: 0.7 });
  document.querySelectorAll('.About_name__hijjd').forEach(function (el, i) {
    el.dataset.delay = String(0.05 * (i + 2));
    if (reduced) { el.style.filter = 'blur(0px)'; el.style.opacity = '1'; el.style.transform = 'none'; }
    else nameIO.observe(el);
  });
  var introIO = new IntersectionObserver(function (entries) {
    entries.forEach(function (en) {
      if (!en.isIntersecting) return;
      var span = en.target.querySelector('span');
      if (span) { span.style.transition = 'clip-path 2.4s cubic-bezier(.22,1,.36,1)'; span.style.clipPath = 'inset(0px 0% 0px 0px)'; }
      introIO.unobserve(en.target);
    });
  }, { threshold: 0.65 });
  document.querySelectorAll('.About_intro__8I09E').forEach(function (p) {
    if (reduced) { var s = p.querySelector('span'); if (s) s.style.clipPath = 'inset(0px 0% 0px 0px)'; }
    else introIO.observe(p);
  });
  var aboutContent = document.querySelector('.About_aboutContent__u3doB');
  var aboutTicking = false;
  function aboutScale() {
    if (!aboutContent || reduced || aboutTicking) return;
    aboutTicking = true;
    requestAnimationFrame(function () {
      aboutTicking = false;
      var r = aboutContent.getBoundingClientRect();
      var p = (innerHeight - r.top) / (innerHeight - 0.15 * innerHeight);
      p = Math.max(0, Math.min(1, p));
      aboutContent.style.transform = 'scale(' + (0.96 + 0.04 * p) + ')';
    });
  }
  window.addEventListener('scroll', aboutScale, { passive: true });
  aboutScale();

  /* ---------------- Work list ---------------- */
  var PROJECT_COLORS = ['#6FCF7D', '#2FB9E8', '#FF8C42', '#5B8DEF', '#1ED760', '#FF7A1A', '#FF2E63', '#FFC93C', '#B4E33D', '#FF5A3C', '#8B7CFF', '#22D3EE'];
  var TITLE_X = 'opacity .35s cubic-bezier(.22,1,.36,1), transform .35s cubic-bezier(.22,1,.36,1), color .35s ease, text-shadow .35s ease, font-weight .35s ease';
  function rgba(hex, a) {
    var n = parseInt(hex.slice(1), 16);
    return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')';
  }
  var workWraps = Array.prototype.slice.call(document.querySelectorAll('.Work_oneProjectWrap__OCJkX'));
  var workTitles = workWraps.map(function (w) { return w.querySelector('.Work_title__iPS5n'); });
  var workCats = workWraps.map(function (w) { return w.querySelector('.Work_projectCategory__g__Cl'); });
  var workHrs = workWraps.map(function (w) { return w.querySelector('.Work_separation__lnPeJ'); });
  var workHover = false;
  function applyWork(i) {
    workWraps.forEach(function (w, k) {
      var color = PROJECT_COLORS[k];
      var st = k === i ? 'active' : (Math.abs(k - i) === 1 ? 'adjacent' : 'inactive');
      var t = workTitles[k], c = workCats[k], hr = workHrs[k];
      if (t) {
        t.style.transition = TITLE_X;
        if (st === 'active') { t.style.opacity = '1'; t.style.transform = 'none'; t.style.fontWeight = '800'; t.style.color = '#ffffff'; t.style.textShadow = rgba(color, 1) + ' 0px 0px 0.2em'; }
        else if (st === 'adjacent') { t.style.opacity = '0.7'; t.style.transform = 'scale(0.8)'; t.style.fontWeight = '600'; t.style.color = '#eee9ff'; t.style.textShadow = rgba(color, 0) + ' 0px 0px 0em'; }
        else { t.style.opacity = '0.5'; t.style.transform = 'scale(0.6)'; t.style.fontWeight = '400'; t.style.color = '#eee9ff'; t.style.textShadow = rgba(color, 0) + ' 0px 0px 0em'; }
      }
      if (c) {
        c.style.transition = TITLE_X;
        if (st === 'active') { c.style.opacity = '1'; c.style.transform = 'none'; c.style.textShadow = rgba(color, 1) + ' 0px 0px 0.2em'; }
        else if (st === 'adjacent') { c.style.opacity = '0.7'; c.style.transform = 'scale(0.9)'; c.style.textShadow = rgba(color, 0) + ' 0px 0px 0em'; }
        else { c.style.opacity = '0.5'; c.style.transform = 'scale(0.8)'; c.style.textShadow = rgba(color, 0) + ' 0px 0px 0em'; }
      }
      if (hr) {
        hr.style.opacity = st === 'active' ? '1' : '0.68';
        hr.style.transform = 'scaleY(' + (st === 'active' ? '1.2' : '0.5') + ')';
      }
    });
  }
  function setWork(i) { if (i < 0) return; applyWork(i); DL.setProject(i); }
  workWraps.forEach(function (w, i) {
    w.addEventListener('mouseenter', function () { workHover = true; setWork(i); });
  });
  var bigCard = document.querySelector('.Work_projectBigCard__6y8VC');
  if (bigCard) bigCard.addEventListener('mouseleave', function () { workHover = false; scrollCentreWork(); });
  function scrollCentreWork() {
    if (workHover || DL.activeSection !== 'work') return;
    var mid = innerHeight / 2, best = -1, bestD = Infinity;
    workWraps.forEach(function (w, i) {
      var r = w.getBoundingClientRect();
      var d = Math.abs((r.top + r.bottom) / 2 - mid);
      if (d < bestD) { bestD = d; best = i; }
    });
    if (best >= 0 && best !== DL.activeProject) setWork(best);
  }
  var workThrottleT = null;
  function workScroll() {
    if (workThrottleT) return;
    workThrottleT = setTimeout(function () { workThrottleT = null; scrollCentreWork(); }, 100);
  }
  window.addEventListener('scroll', workScroll, { passive: true });
  window.addEventListener('resize', workScroll, { passive: true });
  setWork(0);

  /* ---------------- Contact: copy email ---------------- */
  var copyBtn = document.querySelector('.Contact_clipboardButton__2da_V');
  var CHECK_SVG = '<svg xmlns="http://www.w3.org/2000/svg" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2" class="clipboard_svg__icon clipboard_svg__icon-tabler clipboard_svg__icon-tabler-clipboard-check" viewBox="0 0 24 24"><path stroke="none" d="M0 0h24v24H0z"></path><path d="M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2"></path><path d="M9 5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v0a2 2 0 0 1-2 2h-2a2 2 0 0 1-2-2M9 14l2 2 4-4"></path></svg>';
  if (copyBtn) {
    copyBtn.addEventListener('click', function () {
      var done = function () {
        copyBtn.innerHTML = CHECK_SVG + '<p>Email copied to clipboard!</p>';
        if (lenis) lenis.start();
      };
      function fallbackCopy() {
        var ta = document.createElement('textarea');
        ta.value = 'mr.mlokesh7@gmail.com';
        ta.style.position = 'fixed'; ta.style.opacity = '0';
        document.body.appendChild(ta); ta.select();
        try { if (document.execCommand('copy')) done(); } catch (e) {}
        ta.remove();
      }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText('mr.mlokesh7@gmail.com').then(done).catch(fallbackCopy);
      } else fallbackCopy();
    });
  }

  /* ---------------- Contact: window views (intro / form / sent) ---------------- */
  var content = document.querySelector('.Contact_contactContent__dCTCi');
  var ARROW = '<svg xmlns="http://www.w3.org/2000/svg" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2" class="arrow-right_svg__icon arrow-right_svg__icon-tabler arrow-right_svg__icon-tabler-arrow-right" viewBox="0 0 24 24"><path stroke="none" d="M0 0h24v24H0z"></path><path d="M5 12h14M13 18l6-6M13 6l6 6"></path></svg>';
  var SENT_SVG = '<svg xmlns="http://www.w3.org/2000/svg" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="9.917" viewBox="0 0 104 104"><path d="m49.883 73.766-6.552-13.1L12.998 45.5a2.384 2.384 0 0 1 0-4.333l78-28.167-19.284 53.404M65 82.334 73.666 91 91 73.667"></path></svg>';
  var introHTML = content ? content.innerHTML : '';
  function swapView(html, wire) {
    if (!content) return;
    content.style.transition = 'opacity .2s ease';
    content.style.opacity = '0';
    setTimeout(function () {
      content.innerHTML = html;
      content.style.opacity = '1';
      if (wire) wire();
    }, 200);
  }
  function goIntro() { swapView(introHTML, wireIntro); }
  function formHTML() {
    return '<div class="Contact_contactForm__F676l">' +
      '<button type="button" class="Contact_goBackBtn___KbwB">' + ARROW + 'Go back</button>' +
      '<form class="Contact_form__NTXQY">' +
      '<div><label for="name">Name</label><input type="text" id="name" name="name" required placeholder="Enter your name"></div>' +
      '<div><label for="email">Email</label><input type="email" id="email" name="email" required placeholder="Enter your email"></div>' +
      '<div style="height:100%" data-lenis-prevent="true"><label for="message">Message</label><textarea id="message" name="message" required placeholder="Do you want to collaborate on a project, tell a joke, or ask an existential question? Write it here"></textarea></div>' +
      '<div class="Contact_errorMessage__XacMW" style="display:none"><span></span></div>' +
      '<button type="submit">Submit</button>' +
      '<p class="Contact_privacyDisclaimer__AAqnM">I only use your data to reply. <button type="button" class="Contact_privacyLink___1fRf">Privacy Policy</button></p>' +
      '</form></div>';
  }
  function sentHTML() {
    return '<div class="Contact_contactForm__F676l">' +
      '<button type="button" class="Contact_goBackBtn___KbwB">' + ARROW + 'Go back</button>' +
      '<div class="Contact_sentTitle__ePhKA">' + SENT_SVG + '<p>Your message has been successfully sent!</p></div>' +
      '<p class="Contact_sentText__z_fXn"><span>Thank you for reaching out! A confirmation has been sent to your email. Feel free to reply to that email if you’d like to share more details.</span><span>I usually respond within 48 hours, so please keep an eye on your inbox.</span></p>' +
      '</div>';
  }
  var PRIVACY = '<div class="Contact_privacyModalBackdrop__HsRCk"><div class="Contact_privacyModal__c6bQz"><h3>Privacy Policy</h3><p>This Privacy Policy explains how I handle your personal information when you use the contact form on this website. I collect your name and email address solely for the purpose of responding to your inquiry. Your data is kept confidential and will never be shared with third parties or used for marketing purposes. By submitting the contact form, you agree to this use of your data.</p><button type="button">Close</button></div></div>';
  var STR = {
    formError: "I'm really sorry! Something went wrong while trying to send your message. Please try again later.",
    networkError: 'Network error. Please check your connection and try again.'
  };
  function wireIntro() {
    if (!content) return;
    var btn = content.querySelector('.Contact_contactOptions__7rHdc button');
    if (btn) btn.addEventListener('click', function () { swapView(formHTML(), wireForm); });
  }
  function wireForm() {
    if (!content) return;
    var back = content.querySelector('.Contact_goBackBtn___KbwB');
    if (back) back.addEventListener('click', goIntro);
    var form = content.querySelector('form.Contact_form__NTXQY');
    var errBox = content.querySelector('.Contact_errorMessage__XacMW');
    var errSpan = errBox ? errBox.querySelector('span') : null;
    var wrap = content.querySelector('.Contact_contactForm__F676l');
    var privBtn = content.querySelector('.Contact_privacyLink___1fRf');
    if (privBtn) privBtn.addEventListener('click', function () {
      wrap.insertAdjacentHTML('beforeend', PRIVACY);
      var bd = wrap.querySelector('.Contact_privacyModalBackdrop__HsRCk');
      var modal = wrap.querySelector('.Contact_privacyModal__c6bQz');
      var close = function () { if (bd) bd.remove(); };
      bd.addEventListener('click', close);
      modal.addEventListener('click', function (e) { e.stopPropagation(); });
      modal.querySelector('button').addEventListener('click', close);
    });
    if (!form) return;
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var data = {};
      new FormData(form).forEach(function (v, k) { data[k] = v; });
      var submitBtn = form.querySelector('button[type=submit]');
      var fields = form.querySelectorAll('input, textarea');
      var setSending = function (on) {
        fields.forEach(function (f) { f.disabled = on; });
        submitBtn.disabled = on;
        submitBtn.innerHTML = on ? '<div class="Contact_loadingIndicator__oKSOY"></div>' : 'Submit';
      };
      var showError = function (msg) {
        setSending(false);
        if (errBox) errBox.style.display = '';
        if (errSpan) errSpan.textContent = msg;
      };
      if (errBox) errBox.style.display = 'none';
      setSending(true);
      /* Personalized endpoint: compose a real email to M. Lokesh via the
         visitor's mail client (the original posted to its own /api/send). */
      setTimeout(function () {
        var subject = encodeURIComponent('Portfolio contact — ' + (data.name || ''));
        var body = encodeURIComponent((data.message || '') + '\n\n— ' + (data.name || '') + ' (' + (data.email || '') + ')');
        window.location.href = 'mailto:mr.mlokesh7@gmail.com?subject=' + subject + '&body=' + body;
        swapView(sentHTML(), function () {
          var b = content.querySelector('.Contact_goBackBtn___KbwB');
          if (b) b.addEventListener('click', goIntro);
        });
      }, 450);
    });
  }
  wireIntro();
})();
