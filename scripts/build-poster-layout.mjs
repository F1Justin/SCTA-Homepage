import fs from 'node:fs/promises';
import path from 'node:path';
import matter from 'gray-matter';
import sharp from 'sharp';
import { solvePosterWallLayout } from '../src/lib/poster-layout.mjs';
import { activitySourceDate, parseShanghaiDate, posterProminence } from '../src/lib/activity-source.mjs';

const facts = JSON.parse(await fs.readFile('content/event-facts.json', 'utf8'));
const files = (await fs.readdir('content/activities')).filter((f) => f.endsWith('.md'));

const records = await Promise.all(
  files.map(async (file) => {
    const raw = await fs.readFile(path.join('content/activities', file), 'utf8');
    const parsed = matter(raw);
    const { data } = parsed;
    const slug = data.slug || path.basename(file, '.md');
    const eventFact = facts.events?.[slug] || {};
    const date = activitySourceDate(parsed, eventFact.startDate);
    const title = String(data.title || slug).trim();

    let width = Number(data.imageWidth) || 0;
    let height = Number(data.imageHeight) || 0;
    const image = String(data.image ?? '');
    if (image.startsWith('/') && !image.startsWith('//')) {
      const imgPath = path.join('public', decodeURIComponent(image.split('?')[0]));
      try {
        const meta = await sharp(imgPath).metadata();
        if (meta.width && meta.height) {
          const rotated = meta.orientation && meta.orientation >= 5 && meta.orientation <= 8;
          width = rotated ? meta.height : meta.width;
          height = rotated ? meta.width : meta.height;
        }
      } catch {
        // Text-only or missing local poster falls back to plaque aspect ratio
      }
    }

    const prominence = posterProminence(data.prominence, eventFact.seriesId, title);

    return {
      slug,
      title,
      date,
      timestamp: parseShanghaiDate(date).getTime(),
      width,
      height,
      prominence,
    };
  }),
);

records.sort((a, b) => b.timestamp - a.timestamp);

const output = {
  generatedFromCount: records.length,
  slugOrder: records.map((r) => r.slug),
  profiles: {
    desktop: solvePosterWallLayout(records, 1160),
    narrow: solvePosterWallLayout(records, 960),
    tablet: solvePosterWallLayout(records, 720),
  },
};

await fs.writeFile(
  'src/data/poster-layout.generated.json',
  JSON.stringify(output, null, 2) + '\n',
  'utf8',
);

console.log(
  `Generated poster-layout.generated.json (${records.length} activities: desktop=${output.profiles.desktop.rows.length} rows, narrow=${output.profiles.narrow.rows.length} rows, tablet=${output.profiles.tablet.rows.length} rows)`,
);
