/* Services stage — sticky/pinned compositions, arch canvas, liquid title transitions.
   Rebuilt from the live bundle logic (measure → stage vars → scroll progress → crossfade). */
import * as THREE from 'three';
import { mergeVertices, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';

var section = document.getElementById('services');
if (!section) throw new Error('no services');
var track = section.querySelector('[data-services-track]');
var stage = section.querySelector('[data-services-stage]');
var compositions = section.querySelector('[data-compositions]');
var liquidCanvas = section.querySelector('[data-liquid]');
var archCanvasEl = section.querySelector('[data-arch-canvas]');
var archesEl = section.querySelector('[data-arches]');
var counterEl = section.querySelector('[data-counter]');
var stepsEls = Array.from(section.querySelectorAll('[data-step]'));
var headerEl = section.querySelector('[data-header]');
var indicatorEl = section.querySelector('[data-indicator]');
var titles = Array.from(section.querySelectorAll('h4'));
var bodies = Array.from(section.querySelectorAll('[data-body]'));
var articles = Array.from(section.querySelectorAll('[data-service]'));
var reduced = window.matchMedia('(prefers-reduced-motion: reduce)');

var progressObj = { progress: 0 };
var stageMode = false, destroyed = false;
var stageVisible = false, nearVisible = false;
var lastWidth = window.innerWidth;
var arch = null, archReady = false, archFailed = false, archReduceFactor = 1;
var liquid = null, liquidReady = false, liquidFailed = false, liquidFactor = 1;
var st = null, gsapCtx = null;

/* progress -> composition mapping (live bundle `d`) */
function progMap(e) {
  var t = 285 * Math.max(0, Math.min(1, e));
  var a = t < 110 ? 0 : t < 220 ? 1 : 2;
  var r = a === 2 ? 0 : Math.max(0, Math.min(1, (t - (a === 0 ? 65 : 175)) / 45));
  var idx = a + +(r >= 0.5);
  return {
    from: a, to: Math.min(2, a + 1), p: r, active: r > 0 && r < 1, index: idx,
    outgoing: Math.max(0, 1 - r / 0.4), incoming: Math.max(0, (r - 0.55) / 0.45)
  };
}
function smooth(t) { return t * t * (3 - 2 * t); } /* live: from + p*p*(3-2*p) */

/* ---------- arch canvas (module 19014) ---------- */
function createArches(onFail) {
  var comp = getComputedStyle(section);
  var bg = comp.getPropertyValue('--arch-background').trim() || '#0e0621';
  var stone = comp.getPropertyValue('--arch-stone').trim() || '#5e5aac';
  var light = comp.getPropertyValue('--arch-light').trim() || '#9884c6';
  var renderer = new THREE.WebGLRenderer({ canvas: archCanvasEl, alpha: true, antialias: false, stencil: false, powerPreference: 'low-power' });
  renderer.setClearColor(0, 0);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.9;
  var sc = new THREE.Scene();
  sc.fog = new THREE.Fog(new THREE.Color(bg), 9, 36);
  var cam = new THREE.PerspectiveCamera(48, 1, 0.1, 65);
  var shape = new THREE.Shape();
  shape.moveTo(-7, 0); shape.lineTo(-1.85, 0); shape.lineTo(-1.85, 4.1);
  shape.absarc(0, 4.1, 1.85, Math.PI, 0, true);
  shape.lineTo(1.85, 0); shape.lineTo(7, 0); shape.lineTo(7, 10); shape.lineTo(-7, 10); shape.closePath();
  var geo = new THREE.ExtrudeGeometry(shape, { depth: 0.65, bevelEnabled: true, bevelSize: 0.035, bevelThickness: 0.035, bevelSegments: 1, curveSegments: 64, steps: 1 });
  var smoothGeo = toCreasedNormals(geo.index ? mergeVertices(geo) : geo, Math.PI / 6);
  if (smoothGeo !== geo) geo.dispose(); geo = smoothGeo;
  var matStone = new THREE.MeshStandardMaterial({ color: stone, roughness: 0.92, metalness: 0, dithering: true });
  var matBg = new THREE.MeshStandardMaterial({ color: bg, roughness: 1, metalness: 0, dithering: true });
  for (var i = 0; i < 5; i++) {
    var mm = new THREE.Mesh(geo, matStone);
    mm.position.set(1.4, 0, -4.8 * i);
    sc.add(mm);
  }
  var floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 65), matBg);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, -0.04, -15);
  sc.add(floor);
  sc.add(new THREE.HemisphereLight(new THREE.Color(light), new THREE.Color(bg), 0.7));
  var dl1 = new THREE.DirectionalLight(new THREE.Color(light), 1.8); dl1.position.set(5, 7, 3); sc.add(dl1);
  var dl2 = new THREE.DirectionalLight(new THREE.Color(light), 0.2); dl2.position.set(-4, 2, 6); sc.add(dl2);
  var W = 1, H = 1, mobile = false, lastDraw = -1;
  function onCtxLost(e) { e.preventDefault(); if (onFail) onFail(); }
  archCanvasEl.addEventListener('webglcontextlost', onCtxLost);
  try { renderer.debug.onShaderError = function () { if (onFail) onFail(); }; } catch (e) {}
  function resize() {
    lastDraw = -1; /* live A(): cache reset before setSize clears the buffer */
    var e = Math.min(window.devicePixelRatio || 1, mobile ? 1.25 : 1.5, Math.sqrt(12e5 / (W * H))) * archReduceFactor;
    renderer.setPixelRatio(1);
    renderer.setSize(Math.max(1, Math.ceil(W * e)), Math.max(1, Math.ceil(H * e)), false);
  }
  return {
    prepare: function (w, h, isMobile) {
      W = Math.max(1, w); H = Math.max(1, h); mobile = isMobile;
      cam.aspect = W / H; cam.fov = mobile ? 59 : 48; cam.updateProjectionMatrix();
      resize();
    },
    draw: function (t) {
      if (t === lastDraw) return;
      var n = 4.8 * t;
      cam.position.set(mobile ? 0.25 : -0.15, mobile ? 3.1 : 3, 8 - n);
      cam.lookAt(mobile ? -0.5 : -2.5, mobile ? 3.5 : 3.25, -18 - n);
      dl1.intensity = 1.8 + 0.15 * Math.sin(t * Math.PI * 0.5);
      renderer.render(sc, cam);
      lastDraw = t;
      archCanvasEl.dataset.journey = t.toFixed(4);
      archesEl.dataset.arches = 'ready';
    },
    reduce: function () { archReduceFactor = 0.7; resize(); },
    dispose: function () { archCanvasEl.removeEventListener('webglcontextlost', onCtxLost); geo.dispose(); floor.geometry.dispose(); matStone.dispose(); matBg.dispose(); renderer.dispose(); }
  };
}
function archFallback() {
  if (arch) { try { arch.dispose(); } catch (e) {} arch = null; }
  archFailed = true; archReady = false;
  archesEl.dataset.arches = 'fallback';
}
function ensureArch() {
  if (arch || archFailed || destroyed) return;
  try {
    arch = createArches(archFallback);
    arch.prepare(archesEl.clientWidth, archesEl.clientHeight, window.innerWidth < 992);
    archReady = true;
    requestRender();
  } catch (e) { archFallback(); }
}

/* ---------- liquid titles (module 49501) ---------- */
var LIQUID_FRAG = [
  'varying vec2 vUv;',
  'uniform sampler2D from; uniform sampler2D to;',
  'uniform float progress; uniform vec2 resolution; uniform float amplitude;',
  'void main(){',
  '  float envelope=sin(3.14159265*progress);',
  '  float wave=(sin(vUv.x*13.+progress*8.)+0.45*sin(vUv.x*27.-progress*5.))*envelope;',
  '  float boundary=mix(-0.12,1.12,progress)+wave*0.025;',
  '  float distance=vUv.y-boundary;',
  '  float band=exp(-pow(distance/0.12,2.));',
  '  vec2 displacement=vec2(sin(vUv.x*19.+progress*9.), cos(vUv.x*13.-progress*7.));',
  '  vec2 uv=vUv+displacement*amplitude/resolution*band*envelope;',
  '  vec4 a=texture2D(from,uv); vec4 b=texture2D(to,uv);',
  '  gl_FragColor=mix(b,a,smoothstep(-0.012,0.012,distance));',
  '}'
].join('\n');
var LIQUID_VERT = 'varying vec2 vUv; void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
var liquidLines = [['Interactive', 'websites'], ['3D', 'experiences'], ['Design &', 'development']];
function createLiquid() {
  var renderer = new THREE.WebGLRenderer({ canvas: liquidCanvas, alpha: true, antialias: false, depth: false, stencil: false });
  renderer.setClearColor(0, 0);
  var scene = new THREE.Scene();
  var cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 2); cam.position.z = 1;
  var uniforms = {
    from: { value: null }, to: { value: null }, progress: { value: 0 },
    resolution: { value: new THREE.Vector2(1, 1) }, amplitude: { value: 8 }
  };
  var mat = new THREE.ShaderMaterial({ uniforms: uniforms, transparent: true, depthTest: false, depthWrite: false, vertexShader: LIQUID_VERT, fragmentShader: LIQUID_FRAG });
  var quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
  scene.add(quad);
  var textures = [], info = null;
  function texScaleBase() {
    return Math.min(window.devicePixelRatio || 1, info && info.mobile ? 1 : 1.5, 2048 / info.width, 2048 / info.height, Math.sqrt(9e5 / (info.width * info.height)));
  }
  function texScale() { return texScaleBase() * liquidFactor; }
  function resize() {
    var e = texScale();
    renderer.setPixelRatio(1);
    renderer.setSize(Math.ceil(info.width * e), Math.ceil(info.height * e), false);
  }
  return {
    prepare: function (o) {
      info = o;
      var a = texScaleBase(); /* live: texture scale excludes reduce factor; resize applies it */
      var old = textures; textures = [];
      liquidLines.forEach(function (lines) {
        var c = document.createElement('canvas');
        c.width = Math.ceil(o.width * a); c.height = Math.ceil(o.height * a);
        var ctx = c.getContext('2d');
        if (!ctx || !('letterSpacing' in ctx)) throw new Error('Canvas text metrics unavailable');
        ctx.scale(c.width / o.width, c.height / o.height);
        ctx.font = o.font; ctx.fillStyle = o.color; ctx.letterSpacing = o.spacing;
        ctx.textBaseline = 'alphabetic';
        lines.forEach(function (ln, i) { ctx.fillText(ln, 12, 12 + o.baseline + i * o.lineHeight); });
        var t = new THREE.CanvasTexture(c);
        t.minFilter = t.magFilter = THREE.NearestFilter; t.generateMipmaps = false;
        textures.push(t);
      });
      uniforms.resolution.value.set(o.width, o.height);
      uniforms.amplitude.value = o.mobile ? 5 : 8;
      uniforms.progress.value = 0;
      uniforms.from.value = old[0] || null;
      uniforms.to.value = textures[1] || null;
      resize();
      renderer.compile(scene, cam);
      renderer.render(scene, cam);
      old.forEach(function (t) { t.dispose(); });
    },
    draw: function (from, to, p) {
      uniforms.from.value = textures[from];
      uniforms.to.value = textures[to];
      uniforms.progress.value = p;
      renderer.render(scene, cam);
    },
    reduce: function () { liquidFactor = 0.75; if (info) resize(); },
    dispose: function () { textures.forEach(function (t) { t.dispose(); }); mat.dispose(); renderer.dispose(); }
  };
}
function liquidFallback() {
  if (liquid) { try { liquid.dispose(); } catch (e) {} liquid = null; }
  liquidFailed = true; liquidReady = false;
  liquidCanvas.dataset.liquid = 'fallback';
  liquidCanvas.style.visibility = 'hidden';
  requestRender();
}
function positionLiquid() {
  var t = titles[0]; if (!t) return;
  var cs = getComputedStyle(t);
  var r = t.getBoundingClientRect(), n = compositions.getBoundingClientRect();
  var scale = r.height / parseFloat(cs.height) || 1;
  var m42 = 0;
  try { m42 = new DOMMatrixReadOnly(cs.transform).m42; } catch (e) {}
  var s = parseFloat(cs.width) + 24, d = parseFloat(cs.height) + 24;
  liquidCanvas.style.left = ((r.left - n.left) / scale - 12) + 'px';
  liquidCanvas.style.top = ((r.top - n.top) / scale - m42 - 12) + 'px';
  liquidCanvas.style.width = s + 'px';
  liquidCanvas.style.height = d + 'px';
}
function prepareLiquid() {
  if (!liquid || liquidFailed) return;
  var t = titles[0]; if (!t) return;
  var cs = getComputedStyle(t);
  var span = document.createElement('span');
  span.style.cssText = 'display:inline-block;width:0;height:0;vertical-align:baseline';
  if (t.firstElementChild) t.firstElementChild.appendChild(span);
  var r = t.getBoundingClientRect();
  var scale = r.height / parseFloat(cs.height) || 1;
  var u = (span.getBoundingClientRect().top - r.top) / scale;
  span.remove();
  try {
    liquid.prepare({
      width: parseFloat(cs.width) + 24, height: parseFloat(cs.height) + 24,
      font: cs.fontWeight + ' ' + cs.fontSize + ' ' + cs.fontFamily,
      size: parseFloat(cs.fontSize), lineHeight: parseFloat(cs.lineHeight),
      baseline: u, spacing: cs.letterSpacing, color: cs.color,
      mobile: window.innerWidth < 992
    });
    liquidReady = true;
    requestRender();
  } catch (e) { liquidFallback(); }
}
function ensureLiquid() {
  if (liquid || liquidFailed || destroyed || !stageMode || reduced.matches) return; /* live K() gates */
  try {
    liquid = createLiquid();
    positionLiquid(); prepareLiquid();
  } catch (e) { liquidFallback(); }
}

/* ---------- render (live bundle V) ---------- */
/* Live render is on-demand (scroll/ScrollTrigger/IO driven), never a free-running
   RAF loop; the perf guard samples only liquid-draw frame deltas during transitions. */
var rafId = 0, frameDeltas = [], liquidLastTs = 0, perfReduced = false;
function requestRender() { if (!rafId && !destroyed) rafId = requestAnimationFrame(render); }
function archJourney(raw) {
  var m = progMap(raw);
  return m.from + smooth(m.p); /* live: stepped journey, moves only during title transitions */
}
function render(now) {
  rafId = 0;
  if (destroyed) return;
  var tNow = now || performance.now();
  if (stageVisible && arch) {
    try {
      var p;
      if (stageMode) p = progressObj.progress;
      else if (reduced.matches) p = 0;
      else {
        var r = stage.getBoundingClientRect();
        p = Math.max(0, Math.min(1, -r.top / Math.max(1, r.height - window.innerHeight)));
      }
      arch.draw(archJourney(p));
    } catch (e) { archFallback(); }
  }
  if (!stageMode) return;
  var t = progMap(progressObj.progress);
  if (counterEl) counterEl.textContent = '0' + (t.index + 1) + ' / 03';
  stepsEls.forEach(function (el, a) { el.dataset.active = String(a === t.index); });
  var useLiquid = !!(liquidReady && liquid && t.active && stageVisible && !document.hidden);
  liquidCanvas.style.visibility = 'hidden';
  titles.forEach(function (h, e) {
    var isIdx = e === t.index;
    var n = isIdx ? (t.active ? 1 - 0.75 * Math.sin(Math.PI * t.p) : 1) : 0;
    var ty = (isIdx && t.active) ? (t.index === t.from ? -8 * t.p : 8 * (1 - t.p)) : 0;
    h.style.opacity = useLiquid ? '0' : String(n);
    h.style.transform = 'translateY(' + (useLiquid ? 0 : ty) + 'px)';
  });
  bodies.forEach(function (b, e) {
    var o = t.active ? (e === t.from ? t.outgoing : e === t.to ? t.incoming : 0) : +(e === t.index);
    b.style.opacity = String(o);
    b.style.transform = 'translateY(' + (e === t.from ? -8 * (1 - o) : 8 * (1 - o)) + 'px)';
  });
  if (useLiquid) {
    try {
      liquid.draw(t.from, t.to, t.p);
      liquidCanvas.style.visibility = 'visible';
      liquidCanvas.dataset.liquid = 'ready';
    } catch (e) { liquidFallback(); return; }
    /* live perf guard: only liquid-draw deltas, only while a transition is active */
    if (liquidLastTs && tNow - liquidLastTs < 120) frameDeltas.push(tNow - liquidLastTs);
    liquidLastTs = tNow;
    var verdict = frameDeltas.length < 60 ? 'keep'
      : frameDeltas.filter(function (x) { return x > 25; }).length > 12
        ? (perfReduced ? 'fallback' : 'reduce') : 'keep';
    if (frameDeltas.length >= 60) frameDeltas = [];
    if (verdict === 'reduce') {
      perfReduced = true;
      if (liquid) liquid.reduce();
      if (arch) arch.reduce();
    } else if (verdict === 'fallback') { archFallback(); liquidFallback(); }
  } else liquidLastTs = 0;
}
function clearBoxStyles() {
  titles.concat(bodies).forEach(function (el) { el.style.opacity = ''; el.style.transform = ''; });
}

/* ---------- measure + stage setup (live bundle Z) ---------- */
function measureAndSetup() {
  if (destroyed || !titles.length) return;
  if (window.gsap && gsapCtx) { gsapCtx.revert(); gsapCtx = null; }
  if (st) { st.kill(); st = null; }
  clearBoxStyles();
  delete section.dataset.stage;
  track.style.height = '';
  ['--service-font', '--title-height', '--body-height', '--stage-height'].forEach(function (p) { section.style.removeProperty(p); });
  var cs = getComputedStyle(titles[0]);
  var ctx2d = document.createElement('canvas').getContext('2d');
  if (!ctx2d) { if (window.ScrollTrigger) ScrollTrigger.refresh(); return; }
  var c = parseFloat(cs.fontSize);
  ctx2d.font = cs.fontWeight + ' ' + c + 'px ' + cs.fontFamily;
  try { ctx2d.letterSpacing = (-0.035 * c) + 'px'; } catch (e) {}
  var maxLine = Math.max.apply(null, liquidLines.flat().map(function (ln) { return ctx2d.measureText(ln).width; }));
  var d = Math.min(c, (c * (titles[0].clientWidth - 2)) / maxLine);
  section.style.setProperty('--service-font', d + 'px');
  var m = Math.max.apply(null, titles.map(function (e) { return e.offsetHeight; }));
  var u = Math.max.apply(null, bodies.map(function (e) { return e.offsetHeight; }));
  var hMobile = window.innerWidth < 992;
  var g = Math.max(hMobile ? 72 : 80, Math.ceil(Math.max.apply(null,
    Array.from(document.querySelectorAll('nav a, nav button, nav svg')).map(function (e) { return e.getBoundingClientRect().bottom; }).concat([0]))) + 8);
  section.style.setProperty('--service-top', g + 'px');
  var z = document.documentElement.clientHeight;
  var v = z - g - 24;
  var k = headerEl.offsetHeight + parseFloat(getComputedStyle(headerEl).marginBottom);
  var P = parseFloat(getComputedStyle(stage).paddingTop) + parseFloat(getComputedStyle(stage).paddingBottom);
  var E = indicatorEl.offsetHeight + parseFloat(getComputedStyle(indicatorEl).marginTop);
  var M = parseFloat(getComputedStyle(articles[0]).rowGap) || 0;
  var B = m + M + u;
  var L = v - k - P - E - M - u - 2;
  if (!reduced.matches && z >= 650 && B + k + P + E > v && L >= 100) { /* live Z: no desktop-only gate */
    var e = (parseFloat(getComputedStyle(titles[0]).lineHeight) / d) * 2;
    d = Math.min(d, L / e);
    section.style.setProperty('--service-font', d + 'px');
    m = Math.max.apply(null, titles.map(function (x) { return x.offsetHeight; }));
    B = m + M + u;
  }
  stageMode = !reduced.matches && z >= 650 && d >= 48 && (k + B + P + E <= v);
  if (stageMode) {
    section.style.setProperty('--title-height', m + 'px');
    section.style.setProperty('--body-height', u + 'px');
    section.style.setProperty('--stage-height', v + 'px');
    section.dataset.stage = 'true';
    var len = 2.85 * z;
    track.style.height = (v + len) + 'px';
    progressObj.progress = 0;
    if (window.gsap && window.ScrollTrigger) {
      gsap.registerPlugin(ScrollTrigger);
      gsapCtx = gsap.context(function () {
        gsap.to(progressObj, {
          progress: 1, duration: 1, ease: 'none',
          onUpdate: function () { requestRender(); },
          scrollTrigger: {
            trigger: track, start: 'top ' + g + 'px', end: '+=' + len,
            pin: !hMobile && stage, pinType: 'transform', pinSpacing: false, scrub: true,
            onRefresh: function (self) { progressObj.progress = self.progress; requestRender(); }
          }
        });
      }, section);
      var trig = gsapCtx && gsapCtx.data && null;
      var sts = ScrollTrigger.getAll().filter(function (x) { return x.trigger === track; });
      st = sts.length ? sts[sts.length - 1] : null;
    }
    /* live Z tail: re-prepare existing instances, create lazily only when near (K/U gate on k) */
    if (liquid) prepareLiquid();
    if (nearVisible) ensureLiquid();
    if (arch) arch.prepare(archesEl.clientWidth, archesEl.clientHeight, window.innerWidth < 992);
    if (nearVisible) ensureArch();
    requestRender();
    if (window.ScrollTrigger) ScrollTrigger.refresh();
  } else {
    if (liquid) { try { liquid.dispose(); } catch (e) {} liquid = null; liquidReady = false; }
    /* fallback reveals (live: gsap.from each article, 'top 95%', play/reverse) */
    if (!reduced.matches && window.gsap && window.ScrollTrigger) {
      gsapCtx = gsap.context(function () {
        articles.forEach(function (art) {
          gsap.from(art, {
            opacity: 0, y: 12, duration: 0.4,
            scrollTrigger: { trigger: art, start: 'top 95%', toggleActions: 'play none none reverse' }
          });
        });
      }, section);
    } else if (!reduced.matches) {
      articles.forEach(function (art) {
        art.style.opacity = '0'; art.style.transform = 'translateY(12px)';
        art.style.transition = 'opacity .4s ease, transform .4s ease';
      });
      fallbackIO.observe(section);
    }
    if (arch) arch.prepare(archesEl.clientWidth, archesEl.clientHeight, window.innerWidth < 992);
    if (nearVisible) ensureArch();
    requestRender();
  }
}
/* fallback IO (non-stage mode) */
var fallbackIO = new IntersectionObserver(function (entries) {
  if (stageMode) return;
  entries.forEach(function (en) {
    articles.forEach(function (art) {
      var show = en.isIntersecting && art.getBoundingClientRect().top < innerHeight * 0.95;
      art.style.opacity = show ? '1' : '0';
      art.style.transform = show ? 'translateY(0px)' : 'translateY(12px)';
    });
  });
}, { threshold: 0.05 });

/* observers: near-viewport lazy create, stage visibility (live ea/en) */
var fontsReady = false;
function createNearIO() {
  return new IntersectionObserver(function (entries) {
    var hit = entries[0].isIntersecting;
    var was = nearVisible; nearVisible = hit;
    if (hit && !was) {
      if (!fontsReady) return; /* live ee(): gated on fonts H flag */
      if (section.style.getPropertyValue('--service-font')) { ensureLiquid(); ensureArch(); requestRender(); }
      else measureAndSetup();
    }
  }, { rootMargin: document.documentElement.clientHeight + 'px 0px' });
}
var nearIO = createNearIO();
nearIO.observe(section);
var stageIO = new IntersectionObserver(function (entries) {
  var hit = entries[0].isIntersecting;
  var was = stageVisible; stageVisible = hit;
  liquidLastTs = 0; /* live en: O = 0 */
  if (hit && !was && window.ScrollTrigger) ScrollTrigger.refresh();
  requestRender();
});
stageIO.observe(stage);

/* fonts + resize re-measure */
var measureT = null;
function scheduleMeasure() {
  if (measureT) cancelAnimationFrame(measureT);
  measureT = requestAnimationFrame(function () { measureAndSetup(); });
}
var titleFont = (function () { var cs = getComputedStyle(titles[0]); return cs.fontWeight + ' ' + cs.fontSize + ' ' + cs.fontFamily.split(',')[0]; })();
if (document.fonts && document.fonts.load) {
  document.fonts.load(titleFont).then(function () { return document.fonts.ready; }).then(function () {
    if (!destroyed && document.fonts.check(titleFont)) { fontsReady = true; scheduleMeasure(); }
  }).catch(function () {});
  document.fonts.addEventListener('loadingdone', function () { fontsReady = true; scheduleMeasure(); });
} else { fontsReady = true; scheduleMeasure(); }
try { reduced.addEventListener('change', scheduleMeasure); } catch (e) {}
/* live eo: section-width ResizeObserver re-measures */
try {
  var lastSecW = section.clientWidth;
  new ResizeObserver(function () {
    if (section.clientWidth !== lastSecW) { lastSecW = section.clientWidth; scheduleMeasure(); }
  }).observe(section);
} catch (e) {}
window.addEventListener('resize', function () {
  if (window.innerWidth < 992 && window.innerWidth === lastWidth) return;
  lastWidth = window.innerWidth;
  nearIO.disconnect(); nearIO = createNearIO(); nearIO.observe(section); /* live er */
  scheduleMeasure();
});
document.addEventListener('visibilitychange', function () { liquidLastTs = 0; requestRender(); });
window.addEventListener('scroll', function () { if (nearVisible) requestRender(); }, { passive: true });
if (window.DL && window.DL.lenis) window.DL.lenis.on('scroll', function () { if (nearVisible) requestRender(); });

/* no unconditional initial measure: live measures via fonts-ready/loadingdone,
   near-IO entry, resize and section-width RO only */
