/* Hero 3D scene — faithful rebuild of the live Three.js stage:
   david head + emissive eyes/ring, man + torus knot/rings, hands + project disc,
   instanced palms, clouds, water, stars, gradient sphere, bloom + vignette. */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { Water } from 'three/addons/objects/Water.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

var DL = window.DL || (window.DL = {});
var wrapper = document.querySelector('.canvasWrapper');
var host = wrapper ? wrapper.querySelector(':scope > div > div') : null;
if (!wrapper || !host) { DL.setProgress && DL.setProgress(100); throw new Error('no canvas host'); }

var PROJECT_IDS = ['garden', 'residency', 'namma-forge', 'movieverse', 'forge-music', 'forge-clip', 'forge-clone', 'youcan', 'forge-fitness', 'shoe-forge', 'forge-discord', 'lobby-3d'];
var PROJECT_COLORS = ['#6FCF7D', '#2FB9E8', '#FF8C42', '#5B8DEF', '#1ED760', '#FF7A1A', '#FF2E63', '#FFC93C', '#B4E33D', '#FF5A3C', '#8B7CFF', '#22D3EE'];
function projectImg(i) {
  var id = PROJECT_IDS[i];
  return 'assets/images/projects/' + id + '.jpg';
}

/* camera presets (from live bundle) */
var PRESETS_PORTRAIT = {
  home:    { rot: 'none',      look: [-1.6, 7, -15],    pos: [0, 4, 9],       fov: 50 },
  about:   { rot: 'rotTheta',  look: [0, 9.5, 18],     pos: [0, 6.5, 0],     fov: 26 },
  work:    { rot: 'rotZ',      look: [15, 3, 0],       pos: [0, 2.5, 0],     fov: 55 },
  contact: { rot: 'none',      look: [14, 7.5, -11],   pos: [10, 6.5, 0],    fov: 30 },
  else:    { rot: 'none',      look: [-1, 68, -9],     pos: [0, 4, 12],      fov: 50 }
};
var PRESETS_LANDSCAPE = {
  home:    { rot: 'none',      look: [-1.5, 5.9, -15], pos: [0, 4.5, 9],     fov: 35 },
  about:   { rot: 'rotTheta',  look: [-3, 7, 18],      pos: [0, 6.5, -4],    fov: 15 },
  work:    { rot: 'rotZ',      look: [20, 5.5, 0],     pos: [0, 5.5, 0],     fov: 42 },
  contact: { rot: 'none',      look: [15, 7.5, -11],   pos: [13, 6.5, 0],    fov: 30 },
  else:    { rot: 'none',      look: [-1, 68, -9],     pos: [0, 4, 12],      fov: 35 }
};
function presetMap() {
  var w = window.innerWidth, h = window.innerHeight;
  return (w <= 692 || w < h) ? PRESETS_PORTRAIT : PRESETS_LANDSCAPE;
}

var manager = new THREE.LoadingManager();
manager.onProgress = function (url, loaded, total) {
  if (total > 0) DL.setProgress((loaded / total) * 100);
};
manager.onLoad = function () { DL.setProgress(100); };
var texLoader = new THREE.TextureLoader(manager);
var draco = new DRACOLoader(manager);
draco.setDecoderPath('assets/vendor/draco/gltf/');
var gltfLoader = new GLTFLoader(manager);
gltfLoader.setDRACOLoader(draco);

var renderer;
try {
  renderer = new THREE.WebGLRenderer({ antialias: false, alpha: true, stencil: false, depth: false });
} catch (e) { DL.setProgress(100); throw e; }
renderer.setClearColor(0xffffff, 0);
renderer.autoClear = false;
renderer.toneMapping = THREE.NoToneMapping; /* R3F Canvas linear */
renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
var DPR_CAP = 1.5, dpr = Math.min(window.devicePixelRatio || 1, DPR_CAP);
renderer.setPixelRatio(dpr);
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.domElement.style.display = 'block';
host.appendChild(renderer.domElement);
/* precompile: render one frame with everything hidden later */

var scene = new THREE.Scene();
scene.fog = null;

var camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 1000);
camera.position.set(-1.6, 5, -15);

/* shared materials (module 438 of live bundle) */
var matStandard = new THREE.MeshStandardMaterial({ color: new THREE.Color().setHSL(236 / 360, 0.09, 0.63), roughness: 0.35, metalness: 0.8 });
function matGlow(color, intensity) {
  return new THREE.MeshStandardMaterial({ color: 'white', emissive: new THREE.Color(color || '#ff80bf'), emissiveIntensity: intensity || 3, toneMapped: false });
}
/* additive glow helpers (bloom substitutes, alpha-preserving) */
function radialSpriteTexture() {
  var c = document.createElement('canvas'); c.width = c.height = 128;
  var g = c.getContext('2d');
  var rg = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  rg.addColorStop(0, 'rgba(255,255,255,1)');
  rg.addColorStop(0.25, 'rgba(255,255,255,0.55)');
  rg.addColorStop(0.6, 'rgba(255,255,255,0.16)');
  rg.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = rg; g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}
var glowTex = radialSpriteTexture();
function glowSprite(color, scale, opacity) {
  var m = new THREE.SpriteMaterial({ map: glowTex, color: new THREE.Color(color), transparent: true, opacity: opacity, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  var s = new THREE.Sprite(m);
  s.scale.set(scale, scale, 1);
  return s;
}
function glowRingCopy(srcMesh, color, grow, opacity) {
  var m = new THREE.MeshBasicMaterial({ color: new THREE.Color(color), transparent: true, opacity: opacity, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
  var copy = new THREE.Mesh(srcMesh.geometry, m);
  copy.position.copy(srcMesh.position);
  copy.rotation.copy(srcMesh.rotation);
  copy.scale.set(grow, grow, 1);
  copy.userData.isGlowCopy = true;
  return copy;
}

/* lights + gradient sphere (module 79082) */
scene.add(new THREE.AmbientLight('#be98fb', 3));
var dirPink = new THREE.DirectionalLight('#db0054', 0.5); dirPink.position.set(10, 1, -1); scene.add(dirPink);
var spotPink = new THREE.SpotLight('#ed24ff', 500, 0, 20, 0); spotPink.position.set(0, 20, 0); scene.add(spotPink); scene.add(spotPink.target);
var spotBlue = new THREE.SpotLight('#42adfa', 800, 0, 90, 0); spotBlue.position.set(-30, -8, 0); scene.add(spotBlue); scene.add(spotBlue.target);

function gradientTexture() {
  var c = document.createElement('canvas'); c.width = 4; c.height = 512;
  var g = c.getContext('2d');
  var grad = g.createLinearGradient(0, 0, 0, 512);
  /* authored stops [0.1 #a6acf7, 0.3 #181867, 0.6 #9f20df, 0.9 #221c57] are bottom->top;
     canvas top (flipY) maps to sphere top pole, so fraction = 1 - stop */
  grad.addColorStop(0, '#221c57'); grad.addColorStop(0.1, '#221c57'); grad.addColorStop(0.4, '#9f20df');
  grad.addColorStop(0.7, '#181867'); grad.addColorStop(0.9, '#a6acf7'); grad.addColorStop(1, '#a6acf7');
  g.fillStyle = grad; g.fillRect(0, 0, 4, 512);
  var t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
/* gradient sphere is an Environment portal (drei Environment resolution 24):
   it renders into scene.environment only — it never paints in the main view. */
(function () {
  var envScene = new THREE.Scene();
  var envSphere = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 24), new THREE.MeshBasicMaterial({ map: gradientTexture(), side: THREE.BackSide }));
  envScene.add(envSphere);
  var pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(envScene, 0.4).texture; /* live portal renders at 24px — very soft reflections */
  pmrem.dispose();
  renderer.setClearColor(0xffffff, 0);
})();

/* water (module 90117) */
var waterNormals = texLoader.load('assets/images/water_normal.webp');
waterNormals.wrapS = waterNormals.wrapT = THREE.RepeatWrapping;
waterNormals.colorSpace = THREE.SRGBColorSpace; /* drei useTexture default in live build */
var waterGeo = new THREE.PlaneGeometry(600, 600);
var water = new Water(waterGeo, {
  alpha: 0.55, textureWidth: 800, textureHeight: 800, waterNormals: waterNormals,
  sunPosition: new THREE.Vector3(0, 100, 0), /* live passes sunPosition; three Water reads sunDirection (default diagonal) */
  sunColor: '#d19bfd', waterColor: '#7f24ff', distortionScale: 3.7, fog: false
});
water.material.uniforms.time.value = 0;
water.rotation.x = -Math.PI / 2;
scene.add(water);

/* clouds (module 45735) */
var CLOUDS = [
  { scale: 3, width: 500, height: 100, position: [200, 80, -300] },
  { scale: 5, width: -200, height: 75, position: [-80, 20, -330] },
  { scale: 5, width: -200, height: 75, position: [150, 10, -210] },
  { scale: 5, width: -300, height: 105, position: [-190, 90, -240] },
  { scale: 5, width: -200, height: 75, position: [150, 60, 0], rotation: [0, -Math.PI / 2, 0] },
  { scale: 1, width: 200, height: 75, position: [270, 10, -100], rotation: [0, -Math.PI / 2, 0] },
  { scale: 2, width: -200, height: 75, position: [270, 20, 200], rotation: [0, -Math.PI / 2, 0] },
  { scale: 1, width: -300, height: 75, position: [200, 60, 340], rotation: [0, -Math.PI / 2, 0] },
  { scale: 3, width: 100, height: 35, position: [-30, 20, 180] },
  { scale: 2, width: -200, height: 65, position: [-190, 20, 180] },
  { scale: 1, width: -300, height: 105, position: [80, -30, 290] },
  { scale: 1, width: -280, height: 75, position: [-20, 80, 200] }
];
var cloudsTex = texLoader.load('assets/images/clouds.webp');
cloudsTex.colorSpace = THREE.SRGBColorSpace;
var clouds = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1),
  new THREE.MeshBasicMaterial({ map: cloudsTex, side: THREE.DoubleSide, transparent: true, color: '#181d7c', opacity: 0.25 }), CLOUDS.length);
(function () {
  var d = new THREE.Object3D();
  CLOUDS.forEach(function (c, i) {
    /* live: <group scale={s}><Instance position scale={[w,h,1]}> — group scale multiplies position too */
    d.position.set(c.position[0] * c.scale, c.position[1] * c.scale, c.position[2] * c.scale);
    var r = c.rotation || [0, 0, 0];
    d.rotation.set(r[0], r[1], r[2]);
    d.scale.set(c.scale * c.width, c.scale * c.height, c.scale);
    d.updateMatrix();
    clouds.setMatrixAt(i, d.matrix);
  });
  clouds.instanceMatrix.needsUpdate = true;
  clouds.matrixAutoUpdate = false;
})();
scene.add(clouds);

/* stars (drei Stars: radius 80, depth 100, count 2000, factor 4, saturation 0, speed 2) */
(function () {
  var N = 2000, pos = new Float32Array(N * 3);
  for (var i = 0; i < N; i++) {
    var r = 80 + Math.random() * 100;
    var th = Math.random() * Math.PI * 2, ph = Math.acos(2 * Math.random() - 1);
    pos[i * 3] = r * Math.sin(ph) * Math.cos(th);
    pos[i * 3 + 1] = r * Math.cos(ph);
    pos[i * 3 + 2] = r * Math.sin(ph) * Math.sin(th);
  }
  var g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  var sc2 = document.createElement('canvas'); sc2.width = sc2.height = 32;
  var sg = sc2.getContext('2d');
  var rg = sg.createRadialGradient(16, 16, 0, 16, 16, 16);
  rg.addColorStop(0, 'rgba(255,255,255,1)'); rg.addColorStop(0.35, 'rgba(255,255,255,0.85)'); rg.addColorStop(1, 'rgba(255,255,255,0)');
  sg.fillStyle = rg; sg.fillRect(0, 0, 32, 32);
  var sprite = new THREE.CanvasTexture(sc2);
  var m = new THREE.PointsMaterial({ color: 0xffffff, size: 0.5, sizeAttenuation: true, transparent: true, opacity: 0.9, depthWrite: false, map: sprite, alphaTest: 0.01 });
  scene.add(new THREE.Points(g, m));
})();

/* palms (module y) */
var PALMS = [
  { position: [-16, -5, -11], rotation: [2, -0.3, 0.4], scale: 0.9 },
  { position: [-6, -8, -5], rotation: [2.1, -0.2, 0], scale: 1 },
  { position: [14, -8, -33], rotation: [Math.PI / 2, 0.3, 0.7], scale: 1 },
  { position: [-14, -8, -33], rotation: [Math.PI / 2, 0.3, 0.3], scale: 1 },
  { position: [8, -4, -7], rotation: [Math.PI / 2, 0, 0.9], scale: 1 },
  { position: [35, -7, -15], rotation: [Math.PI / 2, 0.6, -2], scale: 1 },
  { position: [18, -8, 8.5], rotation: [Math.PI / 2, 0, -2], scale: 1 },
  { position: [26, -6, 38], rotation: [Math.PI / 2, 0.2, -2], scale: 1.5 },
  { position: [-12, -6, 30], rotation: [Math.PI / 2, 0.2, -2], scale: 1 },
  { position: [-13, -6, 20], rotation: [Math.PI / 2, -0.2, -1], scale: 1.3 },
  { position: [15, -6, 48], rotation: [Math.PI / 2, -0.8, -2.4], scale: 1.4 },
  { position: [10, -9, 18], rotation: [Math.PI / 2, -0.2, -0.4], scale: 1 }
];
function findNode(root3d, name) {
  var found = null;
  root3d.traverse(function (o) { if (!found && o.name === name) found = o; });
  return found;
}
var loadPromises = [];
function loadGLB(url) { return gltfLoader.loadAsync(url); }
loadPromises.push(loadGLB('assets/gltf/palm.glb').then(function (g) {
  var node = findNode(g.scene, 'Howea_f__A001') || g.scene.children[0];
  var geo = node && node.geometry ? node.geometry : null;
  if (!geo) return;
  var mat = new THREE.MeshLambertMaterial({ color: new THREE.Color().setHSL(180 / 360, 0.09, 0.51) });
  var inst = new THREE.InstancedMesh(geo, mat, PALMS.length);
  var d = new THREE.Object3D();
  PALMS.forEach(function (p, i) {
    d.position.set(p.position[0], p.position[1], p.position[2]);
    d.rotation.set(p.rotation[0], p.rotation[1], p.rotation[2]);
    d.scale.setScalar(p.scale);
    d.updateMatrix();
    inst.setMatrixAt(i, d.matrix);
  });
  inst.instanceMatrix.needsUpdate = true;
  inst.matrixAutoUpdate = false;
  scene.add(inst);
}).catch(function () {}));

loadPromises.push(loadGLB('assets/gltf/david.glb').then(function (g) {
  var node = findNode(g.scene, 'david') || g.scene.children[0];
  var grp = new THREE.Group();
  grp.position.set(0, 0, -15);
  var mesh = new THREE.Mesh(node.geometry, matStandard);
  mesh.matrixAutoUpdate = false;
  grp.add(mesh);
  [[-2.3, 1.9, 0.25], [0.3, 3.5, 0.2]].forEach(function (p) {
    var s = new THREE.Mesh(new THREE.SphereGeometry(0.9, 4, 4), matGlow());
    s.position.set(p[0], p[1], p[2]);
    grp.add(s);
  });
  var ring = new THREE.Mesh(new THREE.RingGeometry(6.4, 6.3, 62), matGlow());
  ring.position.set(-1.9, 4, -2);
  ring.rotation.set(1.2, -2.75, 0);
  grp.add(ring);
  scene.add(grp);
}).catch(function () {}));

loadPromises.push(loadGLB('assets/gltf/man.glb').then(function (g) {
  var node = findNode(g.scene, 'man') || g.scene.children[0];
  var outer = new THREE.Group();
  outer.position.set(0, 1, 25);
  outer.rotation.y = Math.PI / 2;
  var inner = new THREE.Group();
  inner.position.set(0, -0.3, 2);
  inner.rotation.z = -0.2;
  var knot = new THREE.Mesh(new THREE.TorusKnotGeometry(0.35, 0.19, 150, 2, 1, 30),
    new THREE.MeshStandardMaterial({ color: '#d9a1d9', roughness: 0.1, metalness: 0.3 }));
  knot.position.set(2.7, 6.5, -1.7);
  knot.rotation.y = 2;
  inner.add(knot);
  var man = new THREE.Mesh(node.geometry, matStandard);
  man.position.set(0, 2, 0);
  man.rotation.set(Math.PI / 2, -0.2, -2.4);
  man.scale.setScalar(0.09);
  inner.add(man);
  outer.add(inner);
  var rings = new THREE.Group();
  rings.rotation.set(-0.2, -0.15, -0.1);
  [[7, Math.PI / 4], [6.9, -Math.PI / 4]].forEach(function (rr) {
    var torus = new THREE.Mesh(new THREE.TorusGeometry(rr[0], 0.025, 30, 60), matGlow());
    torus.rotation.x = rr[1];
    torus.position.set(3, 5.5, 0.5);
    rings.add(torus);
  });
  outer.add(rings);
  scene.add(outer);
}).catch(function () {}));

/* project disc shader (module V) — verbatim uniforms/shader */
var DISC_VERT = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
var DISC_FRAG = [
  'uniform sampler2D oldTextureVar;',
  'uniform sampler2D newTextureVar;',
  'uniform float dissolveFactor;',
  'uniform float blueTintFactor;',
  'uniform float frameAspect;',
  'uniform float oldTextureAspect;',
  'uniform float newTextureAspect;',
  'uniform float imageZoom;',
  'uniform float time;',
  'varying vec2 vUv;',
  'vec4 sampleCovered(sampler2D tex, vec2 uv, float textureAspect, float containerAspect) {',
  '    vec2 fitUv = uv;',
  '    if (textureAspect > containerAspect) {',
  '        float cropX = containerAspect / textureAspect;',
  '        fitUv.x = (uv.x - 0.5) * cropX + 0.5;',
  '    } else {',
  '        float cropY = textureAspect / containerAspect;',
  '        fitUv.y = (uv.y - 0.5) * cropY + 0.5;',
  '    }',
  '    fitUv = (fitUv - 0.5) * imageZoom + 0.5;',
  '    fitUv = clamp(fitUv, vec2(0.0), vec2(1.0));',
  '    return texture2D(tex, fitUv);',
  '}',
  'void main() {',
  '    vec4 color2 = sampleCovered(newTextureVar, vUv, newTextureAspect, frameAspect);',
  '    if (color2.a == 0.0) { discard; }',
  '    vec2 center = vec2(0.5);',
  '    float distanceToCenter = distance(vUv, center);',
  '    float transitionEdge = dissolveFactor * 1.4142;',
  '    float transition = smoothstep(transitionEdge - 0.3, transitionEdge + 0.3, distanceToCenter);',
  '    vec2 offsetFromCenter = vUv - center;',
  '    vec2 directionFromCenter = offsetFromCenter / max(length(offsetFromCenter), 0.0001);',
  '    float edgeMask = smoothstep(0.12, 0.56, distanceToCenter);',
  '    float waveA = sin(distanceToCenter * 7.0 - time * 0.9) * 0.055;',
  '    float waveB = sin(distanceToCenter * 15.0 + time * 0.45) * 0.022;',
  '    float distortion = (waveA + waveB) * edgeMask;',
  '    vec2 distortedUV = vUv + directionFromCenter * distortion;',
  '    vec4 color1 = sampleCovered(oldTextureVar, distortedUV, oldTextureAspect, frameAspect);',
  '    color2 = sampleCovered(newTextureVar, distortedUV, newTextureAspect, frameAspect);',
  '    float gradient = 1.0 - smoothstep(0.3, 0.5, distanceToCenter);',
  '    color1.a *= gradient;',
  '    color2.a *= gradient;',
  '    color1.b *= blueTintFactor;',
  '    color2.b *= blueTintFactor;',
  '    vec4 finalColor = mix(color2, color1, transition);',
  '    gl_FragColor = finalColor;',
  '}'
].join('\n');
function aspectOf(tex) { return tex && tex.image && tex.image.width && tex.image.height ? tex.image.width / tex.image.height : 1; }
var discUniforms = {
  time: { value: 0 }, blueTintFactor: { value: 2 }, oldTextureVar: { value: null },
  newTextureVar: { value: null }, frameAspect: { value: 1 }, oldTextureAspect: { value: 1 },
  newTextureAspect: { value: 1 }, imageZoom: { value: 1.14 }, dissolveFactor: { value: null }, transparent: { value: true }
};
var discMat = new THREE.ShaderMaterial({ uniforms: discUniforms, vertexShader: DISC_VERT, fragmentShader: DISC_FRAG, transparent: true });
var discGroup = new THREE.Group();
discGroup.position.set(20, 8, 0);
discGroup.rotation.y = -Math.PI / 2;
var discRingMat = matGlow('#ffffff', 7.2);
var discRing = new THREE.Mesh(new THREE.RingGeometry(3.25, 3.33, 62), discRingMat);
discGroup.add(discRing);
[[-4, -4.5, -1, -1, 0.9, -0.4], [4, -4.5, -1, -1, -0.9, 0.4]].forEach(function (p) {
  var dia = new THREE.Mesh(new THREE.CircleGeometry(0.8, 4, 0), matGlow('#ffffff', 6.2));
  dia.position.set(p[0], p[1], p[2]);
  dia.rotation.set(p[3], p[4], p[5]);
  dia.userData.isDiamond = true;
  discGroup.add(dia);
});
var discMesh = new THREE.Mesh(new THREE.CircleGeometry(3.25, 32), discMat);
discMesh.position.z = -0.1;
discGroup.add(discMesh);
scene.add(discGroup);

var discTextures = {};
var discState = { dissolve: 1, loading: false, pending: -1 };
function loadDiscTexture(i) {
  if (discTextures[i]) return Promise.resolve(discTextures[i]);
  return new Promise(function (res) {
    texLoader.load(projectImg(i), function (t) {
      /* live uses THREE.TextureLoader directly (no colour-space conversion) */
      discTextures[i] = t; res(t);
    }, undefined, function () { res(null); });
  });
}
function setProjectTexture(i) {
  if (discState.loading) { discState.pending = i; return; }
  discState.loading = true;
  loadDiscTexture(i).then(function (t) {
    discState.loading = false;
    if (!t) { if (discState.pending >= 0) { var p = discState.pending; discState.pending = -1; setProjectTexture(p); } return; }
    discUniforms.oldTextureVar.value = discUniforms.newTextureVar.value;
    discUniforms.newTextureVar.value = t;
    discUniforms.oldTextureAspect.value = aspectOf(discUniforms.oldTextureVar.value);
    discUniforms.newTextureAspect.value = aspectOf(t);
    discState.dissolve = 0;
    discUniforms.dissolveFactor.value = 0;
    if (discState.pending >= 0) { var p2 = discState.pending; discState.pending = -1; setProjectTexture(p2); }
  });
}
loadGLB('assets/gltf/hand.glb').then(function (g) {
  var node = findNode(g.scene, 'FreeF&M001') || g.scene.children[0];
  var m1 = new THREE.Mesh(node.geometry, matStandard);
  m1.position.set(22, 0, 2.5); m1.scale.set(10, -10, 10); m1.rotation.y = -Math.PI / 2;
  scene.add(m1);
  var m2 = new THREE.Mesh(node.geometry, matStandard);
  m2.position.set(22, 0, -2.5); m2.scale.set(10, -10, -10); m2.rotation.y = Math.PI / 2;
  scene.add(m2);
}).catch(function () {});
setProjectTexture(0);

/* post: bloom + vignette, alpha-preserving.
   Live uses @react-three/postprocessing Bloom (intensity 1.6, luminanceThreshold 0.95,
   luminanceSmoothing 0.45, mipmapBlur) + Vignette (darkness .75, offset .1).
   three's UnrealBloomPass forces alpha=1 across its blur targets, which would hide
   the hero title that sits UNDER the transparent canvas (title z-2 < canvas z-1).
   So: render base -> copy (alpha source) -> bloom composite into base ->
   vignette -> final composite restoring alpha = base alpha + bloom luminance,
   letting neon halos bleed over the CSS sky exactly like the live page. */
var FS_VERT = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
function fsMaterial(frag, uniforms) {
  return new THREE.ShaderMaterial({ uniforms: uniforms, vertexShader: FS_VERT, fragmentShader: frag, depthTest: false, depthWrite: false });
}
var copyMat = fsMaterial('uniform sampler2D tDiffuse; varying vec2 vUv; void main(){ gl_FragColor = texture2D(tDiffuse, vUv); }', { tDiffuse: { value: null } });
var vigMat = fsMaterial(
  'uniform sampler2D tDiffuse; uniform float darkness; uniform float offset; varying vec2 vUv;' +
  'void main(){ vec4 texel = texture2D( tDiffuse, vUv );' +
  'float v = smoothstep( 0.8, offset * 0.799, distance( vUv, vec2( 0.5 ) ) * ( darkness + offset ) );' +
  'gl_FragColor = vec4( texel.rgb * v, texel.a ); }',
  { tDiffuse: { value: null }, darkness: { value: 0.75 }, offset: { value: 0.1 } });
var finalMat = fsMaterial(
  'uniform sampler2D tDiffuse; uniform sampler2D tBase; varying vec2 vUv;' +
  'void main(){ vec4 col = texture2D( tDiffuse, vUv ); vec4 base = texture2D( tBase, vUv );' +
  'vec3 bloom = max( col.rgb - base.rgb, vec3( 0.0 ) );' +
  'float ba = max( bloom.r, max( bloom.g, bloom.b ) );' +
  'float a = clamp( base.a + ba, 0.0, 1.0 );' +
  'gl_FragColor = vec4( col.rgb, a ); }',
  { tDiffuse: { value: null }, tBase: { value: null } });
var fsQuad = new FullScreenQuad(copyMat);
function fsRender(mat, target) {
  fsQuad.material = mat;
  renderer.setRenderTarget(target);
  fsQuad.render(renderer);
}
var rtA = new THREE.WebGLRenderTarget(2, 2, { samples: 4, type: THREE.HalfFloatType });
var rtBase = new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType });
var rtOut = new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType });
var bloomPass = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.85, 0.22, 1.35);
function pipelineResize() {
  var w = Math.floor(window.innerWidth * dpr), h = Math.floor(window.innerHeight * dpr);
  rtA.setSize(w, h); rtBase.setSize(w, h); rtOut.setSize(w, h);
  bloomPass.setSize(w, h);
}
pipelineResize();
function renderFrame() {
  renderer.setRenderTarget(rtA);
  renderer.clear();
  renderer.render(scene, camera);
  copyMat.uniforms.tDiffuse.value = rtA.texture;
  fsRender(copyMat, rtBase);
  bloomPass.render(renderer, rtOut, rtA);
  vigMat.uniforms.tDiffuse.value = rtA.texture;
  fsRender(vigMat, rtOut);
  finalMat.uniforms.tDiffuse.value = rtOut.texture;
  finalMat.uniforms.tBase.value = rtBase.texture;
  fsRender(finalMat, null);
}

/* camera rig (module 40636) */
var H_STEP = 1 / 60;
var mVec = new THREE.Vector3(0, 7, 15);
var pVec = new THREE.Vector3(0, 7, -15);
var targetPos = new THREE.Vector3(0, 4, 9);
var targetLook = new THREE.Vector3(-1.6, 7, -15);
var targetFov = 40, rotateMove = 'none', isMoving = false;
var isTouchUA = (function () {
  var e = navigator.userAgent;
  return /Android/i.test(e) || /BlackBerry/i.test(e) || /IEMobile/i.test(e) || /iPhone|iPad|iPod/i.test(e) ||
    (/Mac/.test(e) && navigator.maxTouchPoints && navigator.maxTouchPoints > 2) || /Opera Mini/i.test(e);
})();
function applyPreset(name) {
  var map = presetMap();
  var pr = map[name] || map.home;
  targetLook.set(pr.look[0], pr.look[1], pr.look[2]);
  targetPos.set(pr.pos[0], pr.pos[1], pr.pos[2]);
  targetFov = pr.fov;
  rotateMove = pr.rot;
  isMoving = true;
}
applyPreset('home');
/* section changes driven by main.js look via DL hook */
var lastSection = DL.activeSection || 'home';
DL.sceneSetProject = function (i) {
  var col = new THREE.Color(PROJECT_COLORS[i]);
  discRingMat.emissive.copy(col);
  discGroup.children.forEach(function (ch) {
    if (ch.userData.isDiamond) ch.material.emissive.copy(col);
  });
  setProjectTexture(i);
};
/* mouse parallax worker math inlined (chunk 8147) */
var mouseTarget = null, lastMouseT = 0, mouseTimer = null;
function onMouse(e) {
  var now = performance.now();
  var run = function () {
    lastMouseT = performance.now();
    var a = e.clientX, s = e.clientY, w = window.innerWidth, h = window.innerHeight;
    var r = (a / w - 0.5) * Math.PI * 0.2;
    var f = (s / h - 0.5) * Math.PI * 0.05;
    var radius = 12;
    var y = targetPos.y + radius * Math.sin(-f);
    var x = targetPos.x + radius * Math.sin(rotateMove === 'rotTheta' ? -r : r);
    var z = targetPos.z * Math.cos(r);
    if (rotateMove === 'rotZ' || rotateMove === '-rotZ') {
      mouseTarget = { x: z, y: y, z: x * (rotateMove === '-rotZ' ? -1 : 1) };
    } else mouseTarget = { x: x, y: y, z: z };
  };
  var wait = 100 - (now - lastMouseT);
  if (wait <= 0) run();
  else { if (mouseTimer) clearTimeout(mouseTimer); mouseTimer = setTimeout(run, wait); }
}
if (!isTouchUA) window.addEventListener('mousemove', onMouse, { passive: true });

/* resize */
function onResize() {
  var w = window.innerWidth, h = window.innerHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
  pipelineResize();
  discUniforms.frameAspect.value = w / h;
  applyPreset(lastSection);
}
window.addEventListener('resize', onResize);
discUniforms.frameAspect.value = window.innerWidth / window.innerHeight;

/* performance adaptation (simplified PerformanceMonitor) */
var perfFrames = [], perfAvg = [], flipflops = 0;
function perfTick(now) {
  perfFrames.push(now);
  if (perfFrames.length < 2) return;
  var span = perfFrames[perfFrames.length - 1] - perfFrames[0];
  if (span >= 250) {
    var fps = Math.round(perfFrames.length / span * 1000);
    perfFrames = [];
    perfAvg.push(fps);
    if (perfAvg.length >= 10 && flipflops < 3) {
      var bounds = fps > 90 ? [85, 115] : [30, 59];
      var hi = perfAvg.filter(function (v) { return v >= bounds[1]; }).length;
      var lo = perfAvg.filter(function (v) { return v < bounds[0]; }).length;
      if (hi > 7) { dpr = Math.min(window.devicePixelRatio || 1, DPR_CAP); renderer.setPixelRatio(dpr); pipelineResize(); flipflops++; perfAvg = []; }
      else if (lo > 7) { dpr = 0.8; renderer.setPixelRatio(dpr); pipelineResize(); flipflops++; perfAvg = []; }
    }
    if (perfAvg.length > 14) perfAvg = [];
  }
}

/* main loop */
var clock = new THREE.Clock();
var firstFrame = true;
function tick() {
  requestAnimationFrame(tick);
  var dt = Math.min(clock.getDelta(), 0.1);
  var now = performance.now();
  perfTick(now);
  if (DL.activeSection && DL.activeSection !== lastSection) { lastSection = DL.activeSection; applyPreset(lastSection); }
  if (mouseTarget) { mVec.set(mouseTarget.x, mouseTarget.y, mouseTarget.z); mouseTarget = null; }
  var step = Math.min(dt, H_STEP);
  /* fov damp */
  if (camera.fov !== targetFov) {
    camera.fov = camera.fov + (targetFov - camera.fov) * (1.4 * step);
    camera.updateProjectionMatrix();
  }
  if (isMoving) {
    var dPos = camera.position.distanceTo(targetPos);
    var dLook = pVec.distanceTo(targetLook);
    if (dPos > 0.35 || dLook > 0.35) {
      var k = 2 * step;
      pVec.lerp(targetLook, k);
      camera.lookAt(pVec);
      camera.position.lerp(targetPos, k);
    } else { mVec.copy(camera.position); isMoving = false; }
  } else if (!isTouchUA && document.hasFocus()) {
    camera.position.lerp(mVec, 1.4 * step);
    camera.lookAt(pVec);
  }
  water.material.uniforms.time.value += dt / 3;
  if (discState.dissolve < 1) {
    discState.dissolve = Math.min(1, discState.dissolve + 0.9 * dt);
    discUniforms.dissolveFactor.value = discState.dissolve;
  }
  discUniforms.time.value = 0.002 * now;
  if (DL.loadingComplete) { /* don't burn GPU under the loader; poster img covers until first frame */
    renderer.setClearColor(0xffffff, 0);
    renderFrame();
    if (firstFrame) {
      firstFrame = false;
      var img = host.querySelector('img');
      if (img) img.style.display = 'none';
    }
  }
}
tick();
if (DL.sceneSetProject) DL.sceneSetProject(DL.activeProject || 0);
Promise.all(loadPromises).then(function () { DL.setProgress(100); }).catch(function () { DL.setProgress(100); });
