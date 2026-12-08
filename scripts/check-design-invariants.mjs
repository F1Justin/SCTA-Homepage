import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const errors = [];

// 1. Verify precomputed poster layout meets SCTA design invariants
const layoutPath = path.join(root, 'src/data/poster-layout.generated.json');
if (!fs.existsSync(layoutPath)) {
  errors.push('Missing src/data/poster-layout.generated.json (run scripts/build-poster-layout.mjs)');
} else {
  const layout = JSON.parse(fs.readFileSync(layoutPath, 'utf8'));
  const desktop = layout.profiles?.desktop;
  if (!desktop?.rows?.length) {
    errors.push('Desktop poster layout has no rows');
  } else {
    const flatSlugs = desktop.rows.flatMap((r) => r.cards.map((c) => c.slug));
    if (flatSlugs.length !== layout.slugOrder.length) {
      errors.push(`Desktop row card count (${flatSlugs.length}) !== slugOrder (${layout.slugOrder.length})`);
    }
    for (let i = 0; i < flatSlugs.length; i++) {
      if (flatSlugs[i] !== layout.slugOrder[i]) {
        errors.push(`Chronological order violated at index ${i}: ${flatSlugs[i]} vs ${layout.slugOrder[i]}`);
        break;
      }
    }
    for (const [idx, row] of desktop.rows.entries()) {
      if (row.cards.length > 3) {
        errors.push(`Desktop row ${idx + 1} has ${row.cards.length} cards (invariant: max 3 per row)`);
      }
    }
    const bySlug = new Map(desktop.rows.flatMap((r) => r.cards.map((c) => [c.slug, c])));
    const mingzhu = bySlug.get('mingzhuyan-2026');
    const singleWideSlugs = [
      '民俗幻想乡上海海关学院东方例会',
      '临港东方例会01湖光幻想祭',
      '上财东方例会01东方彩幽树-',
    ];
    if (mingzhu) {
      for (const s of singleWideSlugs) {
        const other = bySlug.get(s);
        if (other && mingzhu.cardW / other.cardW < 1.35) {
          errors.push(
            `Prominence invariant failed: mingzhuyan-2026 (${mingzhu.cardW}px) should be clearly larger than single-school landscape ${s} (${other.cardW}px)`,
          );
        }
      }
    }
  }
}

// 2. Verify no activity poster CSS rule uses object-fit: cover
const editorialCss = fs.readFileSync(path.join(root, 'src/styles/editorial.css'), 'utf8');
if (/\.event-thumb[\s\S]*?object-fit:\s*cover/.test(editorialCss)) {
  errors.push('editorial.css .event-thumb must not use object-fit: cover');
}
const homeCss = fs.readFileSync(path.join(root, 'src/styles/home.css'), 'utf8');
for (const sel of ['.poster-frame img', '.poster-viewer-img', '.scta-event-thumb']) {
  const escaped = sel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp(escaped + '\\s*\\{[^}]*object-fit:\\s*cover');
  if (re.test(homeCss)) {
    errors.push(`home.css ${sel} must not use object-fit: cover`);
  }
}

// 3. Verify detail page sticky columns stretch instead of align-items: start
if (/\.detail-portrait-grid\s*\{[^}]*align-items:\s*start/.test(homeCss)) {
  errors.push('home.css .detail-portrait-grid must use align-items: stretch so .detail-sticky works');
}
if (/\.detail-wide-body\s*\{[^}]*align-items:\s*start/.test(homeCss)) {
  errors.push('home.css .detail-wide-body must use align-items: stretch so .detail-sticky works');
}

// 4. Zero AI-slop round-dot characters, decorative dot icons, or redundant captions / 1:1 wireframe boxes
if (/\.pin-beacon-dot\b/.test(homeCss)) {
  errors.push('home.css must not define decorative round-dot class .pin-beacon-dot');
}
if (/\.poster-viewer-caption\b/.test(homeCss)) {
  errors.push('home.css must not define redundant .poster-viewer-caption bar');
}
if (/\.scta-event-thumb-mat\s*\{[^}]*border:\s*[1-9]/.test(homeCss)) {
  errors.push('home.css .scta-event-thumb-mat must not draw a 1:1 wireframe border box');
}
const dotScanDirs = ['src/components', 'src/app', 'messages'];
const dotRe = /[·•●]/;
function walk(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else if (/\.(ts|tsx|js|mjs|json)$/.test(entry.name)) out.push(full);
  }
  return out;
}
for (const relDir of dotScanDirs) {
  for (const file of walk(path.join(root, relDir))) {
    const content = fs.readFileSync(file, 'utf8');
    if (dotRe.test(content)) {
      errors.push(`Forbidden round-dot character (·/•/●) found in ${path.relative(root, file)}`);
    }
  }
}

const vectorPaths = file => Array.from(fs.readFileSync(path.join(root, file), 'utf8').matchAll(/<path\b[^>]*\bd="([^"]+)"/g), match => match[1]);
const officialPaths = vectorPaths('public/Logos/main矢量版带边距.svg');
if (officialPaths.length === 0 || JSON.stringify(officialPaths) !== JSON.stringify(vectorPaths('public/icons/scta-vis.svg'))) {
  errors.push('Shared VIS artwork disagrees with the original path order or geometry.');
}

if (errors.length) {
  console.error('Design invariant check FAILED:');
  for (const e of errors) console.error(' -', e);
  process.exit(1);
}

console.log('Design invariants verified: zero-crop CSS, strict chronological order, max 3/row, prominence separation, sticky grid alignment, zero AI-slop dots.');
