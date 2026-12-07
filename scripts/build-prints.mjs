import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import matter from 'gray-matter';

// Stable small derivatives for indexes and for static crawlers. Original posters stay in public/content.
const output = 'public/prints';
await fs.mkdir(output, { recursive: true });
for (const file of await fs.readdir('content/activities')) {
  if (!file.endsWith('.md')) continue;
  const { data } = matter(await fs.readFile(path.join('content/activities', file), 'utf8'));
  if (!data.image?.startsWith('/') || data.image.startsWith('//')) continue;
  const source = path.join('public', decodeURIComponent(data.image.split('?')[0]));
  if (!(await fs.stat(source).catch(() => null))) continue;
  const name = data.slug || path.basename(file, '.md');
  await sharp(source)
    .rotate()
    .resize({ width: 850, height: 660, fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 82 })
    .toFile(path.join(output, name + '-display.webp'));
  await sharp(source)
    .rotate()
    .resize({ width: 240, height: 280, fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 76 })
    .toFile(path.join(output, name + '.webp'));
}
