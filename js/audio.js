/* M. Lokesh — audio engine (sound on/off toggle, section soundtracks, work effects).
   Mapping follows the reference implementation (messi-live):
   - intro-soundtrack: hero/home (+ about, contact section) loop after loader
   - works entering: aura-pre-transformation loop + screaming-1, then
     screaming-2 + aura-explosion, explosion-loop takes over on explosion end
   - guestbook-soundtrack: contact message form (guestbook analogue) loop
   - master toggle persists in localStorage; playback starts only after the
     first user gesture (browser autoplay policy), volumes duck with scroll velocity. */
(function () {
  var DL = (window.DL = window.DL || {});
  var STORE_KEY = 'ml-sound-enabled';
  var TRACKS = {
    intro:          { src: 'assets/audio/intro-soundtrack.mp3',     loop: true,  vol: 0.42 },
    guestbook:      { src: 'assets/audio/guerra-di-piero.mp3',      loop: true,  vol: 0.40 },
    preAura:        { src: 'assets/audio/aura-pre-transformation.mp3', loop: true, vol: 0.34 },
    explosionLoop:  { src: 'assets/audio/aura-explosion-loop.mp3',  loop: true,  vol: 0.30 },
    explosion:      { src: 'assets/audio/aura-explosion.mp3',       loop: false, vol: 0.75 },
    scream1:        { src: 'assets/audio/screaming-1.mp3',          loop: false, vol: 0.65 },
    scream2:        { src: 'assets/audio/screaming-2.mp3',          loop: false, vol: 0.65 }
  };
  var els = {}, fadeTokens = {};
  var enabled = true;
  try { enabled = localStorage.getItem(STORE_KEY) !== 'off'; } catch (e) {}
  var unlocked = false;
  var duck = 1, duckTarget = 1;
  var formOpen = false;
  var workAhead = false, workSeqEntered = false, explosionLoopOn = false;

  function el(name) {
    if (!els[name]) {
      var a = new Audio();
      a.src = TRACKS[name].src;
      a.loop = !!TRACKS[name].loop;
      a.preload = 'none';
      a.volume = 0;
      els[name] = a;
    }
    return els[name];
  }
  var fadeState = {}; /* name -> {target, active, done} — prevents poll-driven fade restarts */
  function fadeTo(name, to, ms, done) {
    var a = el(name);
    var st = fadeState[name];
    if (st && st.active && Math.abs(st.target - to) < 0.01) { if (done) st.done = done; return; }
    var tok = (fadeTokens[name] = (fadeTokens[name] || 0) + 1);
    st = fadeState[name] = { target: to, active: true, done: done || null };
    var from = a.volume, t0 = performance.now();
    function step(now) {
      if (fadeTokens[name] !== tok) return;
      var p = ms <= 0 ? 1 : Math.min(1, (now - t0) / ms);
      a.volume = Math.max(0, Math.min(1, from + (to - from) * p));
      if (p < 1) requestAnimationFrame(step);
      else {
        st.active = false;
        if (st.done) { var d = st.done; st.done = null; d(); }
      }
    }
    requestAnimationFrame(step);
  }
  function targetVol(name) { return TRACKS[name].vol * duck; }
  function startLoop(name) {
    var a = el(name);
    a.loop = true;
    if (a.paused) {
      a.volume = 0;
      var p = a.play();
      if (p && p.catch) p.catch(function () {});
    }
    fadeTo(name, targetVol(name), 700);
  }
  function stopLoop(name) {
    var a = els[name];
    if (!a || a.paused) return;
    if (document.hidden) { /* RAF is suspended in background tabs: fades would freeze mid-volume */
      fadeTokens[name] = (fadeTokens[name] || 0) + 1;
      fadeState[name] = { target: 0, active: false, done: null };
      a.volume = 0;
      a.pause();
      return;
    }
    fadeTo(name, 0, 450, function () { a.pause(); });
  }
  function playSfx(name, onEnded) {
    if (!enabled || !unlocked) return;
    var a = el(name);
    a.loop = false;
    try { a.currentTime = 0; } catch (e) {}
    a.volume = targetVol(name);
    if (onEnded) {
      var h = function () { a.removeEventListener('ended', h); onEnded(); };
      a.addEventListener('ended', h);
    }
    var p = a.play();
    if (p && p.catch) p.catch(function () {});
  }

  function workRect() {
    var w = document.getElementById('work');
    return w ? w.getBoundingClientRect() : null;
  }
  function desiredLoops() {
    var out = [];
    if (!enabled || !unlocked || document.hidden) return out;
    if (formOpen) { out.push('guestbook'); return out; }
    var sec = DL.activeSection || 'home';
    var r = workRect();
    var approaching = !!(r && r.top < innerHeight * 0.95 && r.bottom > 0);
    if (sec === 'work' || approaching) {
      out.push('preAura');
      if (explosionLoopOn) out.push('explosionLoop');
      return out;
    }
    out.push('intro'); /* home / about / contact section */
    return out;
  }
  function reconcile() {
    var want = desiredLoops();
    Object.keys(TRACKS).forEach(function (name) {
      if (!TRACKS[name].loop) return;
      var a = els[name];
      var playing = a && !a.paused;
      if (want.indexOf(name) >= 0) {
        if (!playing) startLoop(name);
        else if (Math.abs(a.volume - targetVol(name)) > 0.03) fadeTo(name, targetVol(name), 180);
      } else if (playing) stopLoop(name);
    });
  }
  function workSequenceTick() {
    var r = workRect();
    if (!r) return;
    var vh = innerHeight;
    var ahead = r.top < vh * 0.95 && r.bottom > 0;
    var fullyOut = r.bottom < 0 || r.top > vh;
    if (fullyOut) { workAhead = false; workSeqEntered = false; explosionLoopOn = false; return; }
    if (!enabled || !unlocked) return;
    if (ahead && !workAhead) {
      workAhead = true;
      playSfx('scream1'); /* beforeEnter */
    }
    if (ahead && !workAhead) workAhead = true;
    if ((DL.activeSection === 'work') && ahead && !workSeqEntered) {
      workSeqEntered = true;
      workAhead = true;
      playSfx('scream2');
      playSfx('explosion', function () {
        explosionLoopOn = true;
        reconcile();
      });
      /* fallback if 'ended' is missed (e.g. element was replaced): loop after ~8.1s */
      setTimeout(function () { if (workSeqEntered && !explosionLoopOn) { explosionLoopOn = true; reconcile(); } }, 8200);
    }
    if (ahead) workAhead = true;
  }
  function tick() {
    duck += (duckTarget - duck) * 0.25;
    if (Math.abs(duckTarget - duck) < 0.01) duck = duckTarget;
    workSequenceTick();
    reconcile();
  }

  /* first-gesture unlock (autoplay policy) */
  function unlock() {
    if (unlocked) return;
    unlocked = true;
    reconcile();
  }
  ['pointerdown', 'keydown', 'touchstart'].forEach(function (ev) {
    window.addEventListener(ev, unlock, { passive: true });
  });

  /* scroll-velocity ducking (reference: volume dips while scrolling fast) */
  if (DL.lenis && DL.lenis.on) {
    DL.lenis.on('scroll', function (e) {
      var v = Math.abs((e && e.velocity) || 0);
      duckTarget = 1 - Math.min(0.45, v / 60);
    });
  }

  /* contact form open/close (guestbook analogue) */
  var content = document.querySelector('.Contact_contactContent__dCTCi');
  function syncForm() {
    var open = !!document.querySelector('.Contact_form__NTXQY');
    if (open !== formOpen) { formOpen = open; reconcile(); }
  }
  if (content && window.MutationObserver) {
    new MutationObserver(syncForm).observe(content, { childList: true, subtree: true });
  }
  syncForm();

  document.addEventListener('visibilitychange', function () { reconcile(); });

  /* ---------------- toggle button ---------------- */
  var btn = document.querySelector('.soundToggle');
  function renderToggle() {
    if (!btn) return;
    btn.setAttribute('aria-pressed', String(enabled));
    btn.setAttribute('aria-label', enabled ? 'Turn sound off' : 'Turn sound on');
    btn.classList.toggle('is-off', !enabled);
  }
  function setEnabled(on) {
    enabled = !!on;
    try { localStorage.setItem(STORE_KEY, enabled ? 'on' : 'off'); } catch (e) {}
    renderToggle();
    if (enabled) unlock();
    reconcile();
  }
  if (btn) btn.addEventListener('click', function () { setEnabled(!enabled); });
  renderToggle();

  DL.audio = {
    isEnabled: function () { return enabled; },
    setEnabled: setEnabled,
    toggle: function () { setEnabled(!enabled); },
    playSfx: playSfx,
    getState: function () {
      var playing = Object.keys(els).filter(function (k) { return !els[k].paused; });
      return {
        enabled: enabled, unlocked: unlocked, duck: Math.round(duck * 100) / 100,
        section: DL.activeSection, formOpen: formOpen,
        workAhead: workAhead, workSeqEntered: workSeqEntered, explosionLoopOn: explosionLoopOn,
        playing: playing
      };
    }
  };

  setInterval(tick, 200);
  reconcile();
})();
