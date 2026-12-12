# David Langarica — davidlangarica.dev (1:1 rebuild)

A pixel-for-pixel rebuild of [davidlangarica.dev](https://www.davidlangarica.dev/)
(“David Langarica — Freelance Web Designer & Developer | Mexico”), built from the
Sitepeel clone capture (HTML/CSS/drawings) plus behaviour measured on the live site.

## Run it

Static site — no build step. Serve the folder over HTTP (ES modules + WebGL need it):

```bash
cd "one portfolio website"
python3 -m http.server 8123
# open http://127.0.0.1:8123/
```

## Original stack (identified from the live site)

Next.js (React, CSS Modules) on Vercel · Three.js + react-three-fiber + drei +
@react-three/postprocessing (Bloom/Vignette) · GSAP + ScrollTrigger ·
Lenis smooth scroll (lerp 0.036) · framer-motion · Contentful CMS ·
Umami analytics · Draco-compressed GLBs.

This rebuild uses the same rendering libraries (Three.js 0.170, GSAP 3.12.7,
Lenis 1.3.27 — all vendored under `assets/vendor/`) in plain static form:
same DOM, same class names, same `styles.css` (Sitepeel capture verbatim, with
font/grain URLs pointed at local copies), same camera presets, materials,
lights, shaders, and scroll formulas as the live bundle.

## Structure

- `index.html` — assembled page (layout + sections + loader + scripts)
- `sections/01-header.html`, `sections/02-footer.html` — verbatim Sitepeel sections
- `drawings/drawing-01.svg` — logo artwork, inlined in the header
- `layout.html` — the captured frame (assembled into `index.html` with loader vars + scripts)
- `styles.css` — captured stylesheet verbatim (localised font/grain URLs) + appended
  live-only rules the snapshot missed (loader, Lenis classes, services arch/water
  canvases, contact form/privacy modal, scroll-indicator hidden state, hero
  gradient-text authored form)
- `js/main.js` — loader state machine, Lenis, scrollspy nav, mobile menu +
  hamburger morph, language buttons, scroll-top/indicator, About reveals,
  Work active-project logic, contact copy-email + window views (intro/form/sent, privacy modal)
- `js/scene.js` — Three.js stage: David head + emissive eyes/ring, man + torus
  knot/rings, hands + project disc (dissolve shader), instanced palms/clouds,
  water, stars, gradient Environment portal, camera rig + mouse parallax
  (live worker math inlined), vignette + output passes, adaptive pixel ratio
- `js/services.js` — services stage: font-fit measurement, GSAP-pinned/sticky
  scrub crossfades, liquid-title WebGL transitions, stone-arch canvas
- `assets/` — fonts (Outfit variable woff2, dreamFont otf), GLBs, images,
  project thumbnails, fine-grain.svg, favicon

## Behaviour parity notes

- Loader: asset-progress % (top-right), centre line grows with `--border-width`,
  exit via `--clip-scale` 1→0 over 1.5s, then hero title entrance
  (Creative ↑40px delay .28s, headline delay .05s/.82s mobile, Engineer ↓40px delay .59s).
- Camera presets per section (home/about/work/contact, portrait + landscape maps)
  with mouse parallax (radius 12, rotTheta/rotZ modes) — implemented from the live bundle.
- Work list: scroll-centre + hover active project, per-project glow colours and
  3D disc texture/ring colour sync.
- Services: `--service-font` fit-to-width/height measurement reproduces the live
  values exactly (187.2px @1440×900, 54.6px @390×844); pinned scrub on desktop,
  sticky on mobile; liquid title blend + arch tunnel canvases.
- Contact form: the original posted JSON to its own `/api/send`. This build has
  no backend, so submit composes a real email to mr.mlokesh7@gmail.com via the
  visitor's mail client (mailto) and shows the same sent view.
- Language buttons: single-language build — EN only (ES removed).
- Bloom runs through a custom alpha-preserving pipeline (base render → alpha
  copy → UnrealBloom composite → vignette → final alpha composite), because
  three's UnrealBloomPass forces canvas alpha to 1 everywhere, which would hide
  the hero title that the live design paints *under* the transparent canvas.
  Final alpha = base alpha + bloom luminance, so neon halos bleed over the CSS
  sky exactly like the live page. Threshold/strength are tuned to three's pass
  (live uses postprocessing Bloom @ threshold 0.95/smoothing 0.45/strength 1.6).

## Personalization (M. Lokesh)

The design/code above is personalized for **M. Lokesh** (github.com/lokesh12dev),
without altering layout or behaviour systems:

- Identity: title/meta, loader credit, footer credit, About heading
  (“Hey! I'm / M. / Lokesh”), bio, Chennai headline, “L” monogram logo, favicon.
- Photo: `assets/images/portrait.jpg` — **to use the navy-shirt photo from chat,
  drop that exact file over `assets/images/portrait.jpg`** (the chat attachment
  isn't saved to disk; the Formal ID portrait from Downloads is used meanwhile).
  The About “Now playing” card became a GitHub card (@lokesh12dev, Chennai, India).
- Work: 12 projects in the owner's order (A garden full of clothes, Residency,
  Web browser game, Ticket booking platform, Open-source music app, Forge
  Clip, Forge Clone, YouCan, Forge Fitness, Shoe Forge, Forge Discord,
  3D Lobby) with live links and per-site screenshots captured as the 3D disc
  textures; clicking any row opens its site. Scroll-centre activation and
  hover override match the live bundle exactly (verified 0→11 monotonic at
  1440px and 390px, zero console errors). Note: the supplied
  github.com/lokesh12dev/namma-forge URL returns 404 (no such public repo),
  so that row links the live game at namma-forge-game.vercel.app instead.
  The old lokesh-online-three portfolio is intentionally not linked anywhere.
- Contact/socials: mr.mlokesh7@gmail.com (mailto + copy button + footer),
  GitHub, Instagram (@_im_lokesh___), WhatsApp (+91 number from résumé).
  The form composes a real email via the visitor's mail client (mailto) and
  shows the sent view. ES language button removed (single-language build).

## Audio system (`js/audio.js`, `assets/audio/`)

Seven tracks (intro-soundtrack, screaming-1/2, aura-pre-transformation,
guerra-di-piero, aura-explosion, aura-explosion-loop) mapped from the
reference implementation: intro loop on home/about/contact, Work entry
sequence (pre-aura loop + screaming-1 → screaming-2 + explosion →
explosion-loop), guestbook track while the contact form is open. Nav sound
toggle (speaker icon, persisted in localStorage, default on) gates
everything; playback starts on first pointer/key gesture (autoplay policy),
volumes duck slightly with scroll velocity, loops pause immediately in
hidden tabs, and all fades are restart-safe. Verified live in-browser:
every section/form transition starts and stops the correct tracks.

## Audit fixes

- Logo click now scrolls home (previously only prevented default).
- Loader 10ms interval is cleared on finish; scroll handlers
  (scroll-top indicator, about scale) are RAF-throttled with cached elements.
- Copy-email falls back to a textarea copy when the Clipboard API fails.
- `sections/01-header.html` mirror synced (relative links, L logo, sound toggle).
- 17 unreferenced images deleted (~1.6 MB); folder 5.5 MB → 4.6 MB.
- Forge Clip row repointed: the supplied vercel.run login URL now returns
  410 Gone (expired sandbox), so it links lokesh12dev.github.io/forge-clip/.
- Dead ES-switch code removed (single-language build); hero renderer pauses
  under the loader; og/theme-color meta added; avatar alt corrected.

## Services stage corrections (verified against live)

`js/services.js` was audited line-by-line against the live bundle (modules
19014/49501 + the services component) and fixed where the rebuild deviated:

- Arch journey: live moves the camera in stepped segments
  (`from + p²(3−2p)` per title transition, holding between them), not a
  continuous global smooth. Journey now matches live to ±0.003, including
  the `data-journey` canvas attribute.
- Creased-normals angle π/6 (was π/3) — arch edges now render with the same
  strong bands as live.
- Arch resize resets the last-drawn cache (live `y=-1`), so a perf-resize no
  longer blanks the canvas while settled.
- Perf guard matches live: on-demand rendering (no free-running RAF loop) and
  frame deltas sampled only during liquid transitions. Previously the guard
  falsely reduced resolution then fell back (arches vanished) mid-scroll.
- Font-shrink condition no longer desktop-only; fallback (short viewport)
  reveals are per-article GSAP `from` at `top 95%` with play/reverse;
  lazy arch/liquid creation gated on near-viewport entry and fonts-ready,
  matching live. Liquid texture scale excludes the reduce factor (resize only).

Verified live-vs-local at 1440×900 and 390×844 across 11 scroll fractions
(rects/vars/opacities identical; settled-frame pixel diff ≈0), plus the
600px-height fallback path and desktop↔mobile resize mid-section.

## Verified

Side-by-side against the live site at 1440×900 and 390×844 (desktop + mobile nav):
hero, loader, About reveals, services stages, Work hover/scroll, contact window
and form, mobile menu — matching layout, type metrics (incl. computed
`--service-*` vars), colours, and canvas scene framing/colours. No console errors;
all fonts/images/models load locally.
