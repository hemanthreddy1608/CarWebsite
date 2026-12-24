# NOCTIS
## Overview
A single-page scrollytelling showcase for **NOCTIS** (fictional electric performance vehicle brand), built with plain HTML, CSS, and vanilla JavaScript.

## Overview

NOCTIS is designed around a blackout night atmosphere where the vehicle's lighting is the primary illumination. The site uses `<canvas>`-drawn WebP image sequences scrubbed by scroll progress, flat dark surfaces, `1px` hairlines, and architectural typography—with zero frameworks, build tools, or runtime npm dependencies.

## Features & Sections

1. **Preloader & Progressive Asset Queue**
   - Loads hero frames `1–40` before revealing the page, displaying a centered wordmark, expanding xenon hairline, and `000`–`100` mono counter.
   - Continues preloading remaining hero frames (`41–430`) and dismantle frames (`1–144`) sequentially in the background.
   - Automatically selects `1600×900` desktop sequences or `960×540` `-mobile` sequences below `768px` viewport width.

2. **Section 1 — Hero (`600vh` pinned)**
   - Sticky `<canvas>` scrubbing 430 continuous WebP frames (`0.15` lerp smoothing, `devicePixelRatio` capped at `2`).
   - Four sky-positioned text chapters (`0–12%`, `22–40%`, `50–68%`, `80–100%`) with line-mask reveals and a `1px` xenon bottom progress bar.
   - Left-edge telemetry HUD tracking active chapter (`01/04`–`04/04`), speed (`000`–`118 KM/H`), and distance (`0.0`–`4.2 KM`), fading to `#07080A` over the final `5%` of scroll.

3. **Section 2 — Statement (`100vh`)**
   - Centered display sentence (`"Every part was designed to disappear into one line of light."`) illuminating word-by-word from `15%` to `100%` opacity with scroll.

4. **Section 3 — Dismantle (`350vh` pinned)**
   - Sticky `<canvas>` scrubbing 144 exploded-engineering frames; scrolling forward disassembles the vehicle, scrolling back reassembles it.
   - After `70%` scroll progress, four callouts (`BODY`, `LIGHT`, `DRIVE`, `BATTERY`) appear sequentially with xenon dots and `1px` SVG leader hairlines anchored to the rendered car frame.

5. **Section 4 — The Lineup (`100vh` accordion)**
   - Five models (`01 GT-E`, `02 S`, `03 X`, `04 R`, `05 ONE`) aligned to a shared `72%` floor hairline.
   - Desktop: `80ms` hover-debounced horizontal flex accordion (`GT-E` open by default), `12:52` width ratio, `6%` slide-in car entry, 3-column specs, 4 flat finish swatches, and `"Configure →"` action.
   - Mobile (`< 768px`): vertically stacked `72px` expandable rows.
   - Keyboard accessible with `aria-expanded` toggles and `ArrowLeft`/`ArrowRight`/`ArrowUp`/`ArrowDown`/`Home`/`End` navigation.
   - *Note:* `05 ONE` currently uses `assets/frames/dismantle/frame_0001.webp` as a placeholder until `assets/cars/one.webp` is added.

6. **Section 5 — Reserve (`100vh`) & Footer**
   - Centered `"Drive the night."` CTA with inline allocation drawer pre-synced to the chosen lineup model and finish swatch.

7. **Global Effects & Accessibility**
   - **Film Grain**: Noise tile rendered once to an offscreen canvas and shifted at `8fps` (`3.5%` opacity).
   - **Headlight Cursor**: Desktop `(pointer: fine)` custom `6px` dot / `28px` ring (`0.18` lerp) that morphs into a `44×2px` horizontal light bar with contextual mono labels (`VIEW`, `RESERVE`, `MENU`, `OPEN`, `CONFIGURE`) and a `120ms` click flash.
   - **Responsive Canvas Fitting**: `cover`-fit on landscape viewports and vertically centered `contain`-fit on portrait viewports.
   - **Reduced Motion**: Under `prefers-reduced-motion: reduce`, sticky pinning is disabled and static keyframes are shown for Hero (`0%`, `35%`, `65%`, `100%`) and Dismantle (first and last frame) with the native cursor preserved.

## Design System

- **Palette**: `--asphalt #07080A`, `--graphite #121418`, `--fog #8A8F98`, `--bone #EDEAE4`, `--xenon #CFE3FF`, `--taillight #E1251B`, `--hairline rgba(237, 234, 228, 0.12)`
- **Typography** (Google Fonts):
  - Display: `Archivo` variable font (`wdth` axis, `font-stretch: 125%`, weights `300`/`400`)
  - Body: `Inter` (`400`, `15–17px`, `line-height: 1.6`, max `52ch`)
  - HUD / Mono: `JetBrains Mono` (`400`, `11–12px`, uppercase, `letter-spacing: 0.12em`)
- **Motion**: `cubic-bezier(0.16, 1, 0.3, 1)` across transitions
- **Visual Rules**: Flat solid surfaces, `1px` hairlines, photography, and type only—no gradients, blurs, glassmorphism, drop shadows, or rounded cards.

## Project Structure

```text
├── index.html                  # Semantic single-page markup
├── styles.css                  # Tokens, typography, layout, accordion & reduced-motion rules
├── config.js                   # Tunable heights, scroll ranges, frame counts, callouts & models
├── main.js                     # Preloader, canvas renderer, cursor, grain, accordion & reserve UI
├── .gitignore                  # Excludes unoptimized source archives/frames from Git
└── assets/
    ├── cars/                   # 1600x900 WebP studio side profiles (gt-e, s, x, r)
    └── frames/
        ├── hero/               # 430 desktop WebP frames (1600x900, q78) — 14.28 MB
        ├── hero-mobile/        # 430 mobile WebP frames (960x540, q72) — 6.67 MB
        ├── dismantle/          # 144 desktop WebP frames (1600x900, q78) — 10.42 MB
        └── dismantle-mobile/   # 144 mobile WebP frames (960x540, q72) — 4.89 MB
```

## Configuration

All tunable parameters live in `config.js` under `window.NOCTIS_CONFIG`:
- `sections`: Heights for Hero, Statement, Dismantle, Lineup, and Reserve (`600vh`, `100vh`, `350vh`, `100vh`, `100vh`).
- `frames`: Sequence counts (`430` hero, `144` dismantle), desktop/mobile path prefixes, and initial preloader batch size (`40`).
- `hero`: Scroll chapter ranges, speed/distance ceiling, and fade-to-black start (`0.95`).
- `dismantle`: Callout reveal threshold (`0.70`), stagger (`0.06`), and percentage coordinates (`dot` and `anchor`) for each callout.
- `lineup`: Model metadata, specs, image paths, and exterior finish swatches.

## Running Locally

Serve the root folder over any static HTTP server (required for clean `<canvas>` image rendering and font loading):

- **VS Code Live Server**: Right-click `index.html` and select **Open with Live Server**.
- **Node (`serve`)**:
  ```bash
  npx serve .
  ```
- **Python**:
  ```bash
  python -m http.server 5500
  ```

Then open `http://localhost:5500` (or the port printed by your server).

## License & Brand Notice

**NOCTIS** is a fictional electric car brand created for demonstration purposes (`© 2026 NOCTIS`).
