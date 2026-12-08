# SCTA Website Design Invariants & Release Gates

This document locks the visual, structural, and functional invariants of `scta.cc` so every iteration is strictly cumulative and never re-introduces previously resolved regressions.

## 1. Frozen Core Assets (Do Not Regress)

- **Hero WebGL2 Point Field (`src/lib/estuary-engine.mjs`, `public/estuary-field/`)**: Shanghai Doll -> blossoming petals -> Yangtze Estuary campus map morph, interactive campus pins, joint-event arcs, and `prefers-reduced-motion` static fallback.
- **Architectural Shell & Palette**: Dark ink header (`#19161B`) with brick crimson rule (`#990033`), tricolor footer lintel (`#990033`, `#FFB310`, `#56A0D3`), warm stone (`#F2EEE6`) and xuan-paper (`#FBF9F4`) exhibition surfaces, and original SCTA red/blue welcome copy.
- **Data & Production Capabilities**: Full `zh` / `en` / `ja` i18n (`check:i18n`), structured `event-facts` (`check:content`), collapsible `ActivityAnnouncements`, native `<dialog>` `PosterViewer`, 32-school heraldic crest directory with campus vs. event QQ group split, static 404 HTML, JSON-LD, sitemap, and the dedicated `jiyouying-vi` special page.

## 2. Non-Negotiable Visual & Layout Invariants

### A. Zero Poster Cropping (Site-Wide)
- Activity posters MUST NEVER use `object-fit: cover` or fixed-ratio thumbnail boxes anywhere (`/`, `/activities`, `/activities/[id]`, `/schools/[id]`, series lists).
- Rendered poster `width / height` ratio must stay within **2%** of `naturalWidth / naturalHeight`.

### B. Poster Wall (`/`, `/activities`)
- **Strict Chronological Order**: Always newest-first, reading left-to-right, top-to-bottom. No column reordering that scrambles chronology.
- **Area-Decoupled Editorial Prominence**: Poster natural size is driven by target visual area $A_0 \cdot q_i$ and original aspect ratio $r_i$:
  $$w_i^* = \sqrt{A_0 q_i r_i}, \qquad h_i^* = \sqrt{\frac{A_0 q_i}{r_i}}$$
  with a readable minimum width floor for ultra-tall posters (e.g. `r = 0.56`).
  - SCTA flagship events (e.g. *东方明珠宴* THO/ONLY editions, marked `featured`) receive higher visual area weight ($q \approx 2.0\text{–}2.2$ for wide flagships; elevated emphasis for portrait flagships).
  - Single-school / local campus meetups always receive normal weight ($q = 1.0$) regardless of whether their poster is portrait, square, or landscape — a single-school horizontal poster must never inflate to flagship scale.
- **Natural Uncropped Heights & TeX Elastic Gaps**:
  - Cards inside a row align naturally (`align-items: flex-start`) and keep their natural uncropped proportions — never force equal row height across mixed ratios.
  - Desktop rows contain at most **2–3 cards** (never cramped 4-column strips).
  - Horizontal spacing acts as elastic TeX glue (`22px–76px`); if an awkward ratio pair would force excessive stretch or crushing, allow clean intentional breathing space rather than distorting boxes.
- **Organic Hand-Pasted Spirit**: Keep subtle deterministic zine tilt (`±0.45°` to `±1.15°`) that smoothly straightens (`0°`) and lifts on hover/focus; no toy toggle switch in the UI; respects `prefers-reduced-motion`.
- **Offline Precomputation**: Precompute canonical desktop/narrow/tablet layouts at build time (`scripts/build-poster-layout.mjs`) into static JSON so SSR renders with zero layout shift; dynamic search/filter subsets reuse the exact same layout solver on the client.

### C. Activity Detail Page (`/activities/[id]`)
- **Portrait / Square Posters (`r < 1.25`)**: Two-column layout with the uncropped, matted full-proportion poster on the left (~42% width, `position: sticky` while reading) and structured metadata, facts, body, announcements, related clubs, and series on the right. No empty left-hand TOC sidebar.
- **Wide / Landscape Posters (`r >= 1.25`)**: Full-width uncropped matted hero showcase at the top, followed by a clean reading layout below so wide artwork is neither squished nor cropped.
- **Category Consistency**: All *东方明珠宴* editions consistently classify and display as `THO` on both poster walls and detail pages.
- **Special Edition Preservation**: `/activities/jiyouying-vi` remains intact.

### D. Schools Directory (`/schools`, `/schools/[id]`)
- `/schools` uses the same uncropped 6-column heraldic crest gallery language as the homepage, with working multilingual search.
- `/schools/[id]` splits campus groups and event/visitor groups clearly and lists related events without cropping posters.

### E. Hero Spatial Composition, Typography & Zero AI-Slop Dots
- **Zero Round-Dot Separators / Decorative Dots**: Visible `·` (U+00B7), `•` (U+2022), `●` (U+25CF), and decorative round-dot indicator elements (e.g., `.pin-beacon-dot`) are forbidden in UI templates and message strings; use clean slashes (`/`), whitespace, or crisp vertical crimson rules instead.
- **Zero-Button Hero Canvas**: No playback buttons, close buttons, or boxed floating HUD cards on the Hero right side; clicking non-school space toggles Shanghai Doll ↔ Yangtze Estuary, clicking a campus triggers 3D camera zoom + spotlight + floating heraldic card with hairline leader, and the Doll may overlap gracefully behind the stone-printed right-bottom colophon.
- The hero's left action group provides a keyboard-accessible pause control for the point field. Reduced-motion mode shows the stationary artwork without this control.
- **Off-Season Schedule Plinth**: When no upcoming events are scheduled (`upcoming.length === 0`), the left Hero plinth transitions calmly into an ink-topped "最近举办" (`is-quiet`) state listing the 2 most recent completed events plus a quiet off-season note, keeping Hero vertical rhythm balanced year-round.
- **Restrained Structural Hairlines**: On detail pages (`/activities/[id]`, `/schools/[id]`), separate sections by generous whitespace rather than stacked heavy horizontal borders.
- **Unified Editorial Serif Stack**: Display headings use a full-coverage CJK serif stack (`Source Han Serif SC` / `Songti SC` / `Noto Serif CJK SC`) so no Chinese headline mixes subset and fallback fonts.
- **VIS-Compliant Header & Adaptive Dark Mode**: Header and footer use the official horizontal SCTA primary vector lockup (`main矢量版带边距.svg` with `上`-unit clearspace); all pages and the WebGL2 point field adapt natively to `prefers-color-scheme: dark` with deep obsidian ground, luminous tri-primary particles, dark plinth shadows (`--plinth-shadow`), and clean frameless university crests (no artificial white squares or circular radial halos).
- **Unified Full-Viewport Lightbox & Frameless Thumbnails**: All clickable artwork across posters, reading prose, announcements, and `jiyouying-vi` opens the single full-viewport `ImageLightbox` (with 1:1 zoom toggle), inline detail posters always render full-resolution `poster.src` without redundant "点击查看大图" bars, and `EventRows` thumbnails render at their natural aspect ratio with zero 1:1 wireframe boxes.

## 3. Release Verification Gates

Every change before commit/push must pass:
1. `npm run check:i18n`
2. `npm run check:content`
3. `npm run typecheck`
4. `npm run lint` (`--max-warnings 0`)
5. `npm run build`
6. Live browser verification on desktop (`1440x900`) and mobile (`390x844`) covering `/`, `/en`, `/ja`, `/activities`, `/activities/第五届东方南堂界遇`, `/activities/mingzhuyan-2026`, `/activities/jiyouying-vi`, `/schools`, `/schools/sjtu`, `/about`:
   - 0 console errors, 0 failed network requests, 0 broken images, 0 horizontal overflow (`scrollWidth <= innerWidth`),
   - 0 posters using `object-fit: cover` or aspect ratio distortion > 2%,
   - Visual screenshot inspection confirming actual aesthetic quality.
