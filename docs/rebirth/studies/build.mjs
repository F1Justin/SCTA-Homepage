import fs from 'node:fs/promises';
import path from 'node:path';
import matter from 'gray-matter';
import sharp from 'sharp';

const output = process.argv[2];
if (!output)
  throw new Error(
    'Run node docs/rebirth/studies/build.mjs <output-directory> from the repository root',
  );
const modes = ['journal', 'stage', 'register'];
const locales = ['zh', 'en', 'ja'];
const copy = {
  zh: [
    '上海高校东方联合会',
    '活动档案',
    '活动日程',
    '舞台绘图',
    '同济大学 · 东方济悠樱 VI',
    '自 2023 年起，上海的高校东方同好在这里相聚、演出与创作。',
    '首页',
    '活动记录',
    '中文原文',
    '同人作品',
    '上海高校',
    '东方联合会',
  ],
  en: [
    'Shanghai Collegiate Touhou Association',
    'Event archive',
    'Programme',
    'Stage artwork',
    'Tongji University · Jiyouying VI',
    'Since 2023, Shanghai’s campus Touhou circles have gathered to play, perform and create together.',
    'Home',
    'Event record',
    'Chinese original',
    'Fan works',
    'Shanghai Collegiate',
    'Touhou Association',
  ],
  ja: [
    '上海高校東方連合会',
    'イベント記録',
    '開催日程',
    'ステージイラスト',
    '同済大学・東方済悠桜 VI',
    '2023年から、上海の大学の東方ファンが集い、ライブや同人創作を楽しんでいます。',
    'ホーム',
    '開催記録',
    '中国語原文',
    '同人作品',
    '上海高校',
    '東方連合会',
  ],
};
const esc = (s) =>
  String(s).replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
const source = 'content/activities';
const imageDir = path.join(output, 'art');
await fs.mkdir(imageDir, { recursive: true });
const records = [];
for (const name of (await fs.readdir(source)).filter((s) => s.endsWith('.md'))) {
  const src = matter(await fs.readFile(path.join(source, name), 'utf8'));
  const alias = src.data.slug || name.slice(0, -3);
  const pic = src.data.image && path.join('public', src.data.image.split('?')[0]);
  const image = 'p' + records.length + '.webp';
  const found = pic && (await fs.stat(pic).catch(() => null));
  if (found)
    await sharp(pic)
      .rotate()
      .resize({ width: 760, withoutEnlargement: true })
      .webp({ quality: 78 })
      .toFile(path.join(imageDir, image));
  const rec = {
    alias,
    date: new Date(src.data.date).toISOString(),
    image: found ? image : '',
    text: {},
  };
  for (const l of locales) {
    const tr =
      l === 'zh'
        ? src
        : await fs
            .readFile(path.join(source, l, name), 'utf8')
            .then(matter)
            .catch(() => src);
    rec.text[l] = [
      tr.data.title,
      tr.content
        .trim()
        .split(/\n\s*\n/)
        .find((s) => /^[^!<#\[]/.test(s))
        ?.replace(/[*#]/g, '')
        .slice(0, 270) || '',
    ];
  }
  records.push(rec);
}
records.sort((a, b) => b.date.localeCompare(a.date));
await sharp('public/content/activities/jiyouying-vi/stage.webp')
  .resize(1150)
  .webp({ quality: 83 })
  .toFile(path.join(imageDir, 'stage.webp'));
await fs.copyFile(new URL('./studies.css', import.meta.url), path.join(output, 'study.css'));
const selected = records.find((r) => r.alias === 'lingang-th03'),
  feature = records.find((r) => r.alias === 'jiyouying-vi');
for (const mode of modes)
  for (const l of locales) {
    const d = path.join(output, mode, l);
    await fs.mkdir(d, { recursive: true });
    const t = copy[l],
      dt = (r) =>
        new Intl.DateTimeFormat(l, {
          year: 'numeric',
          month: 'short',
          day: 'numeric',
          timeZone: 'Asia/Shanghai',
        }).format(new Date(r.date));
    const pic = (file, cl = '') =>
      file ? '<img class="' + cl + '" src="../../art/' + file + '" alt="">' : '';
    const url = (r) => 'event-' + encodeURIComponent(r.alias) + '.html';
    const link = (r, body, cl = '') =>
      '<a class="' + cl + '" href="' + url(r) + '">' + body + '</a>';
    const title = (r) => esc(r.text[l][0]);
    const dates = records.filter((r) => r.date >= '2026-12-02').reverse();
    function rows(list) {
      return (
        '<div class="rows">' +
        list
          .map((r) =>
            link(
              r,
              '<time>' + dt(r) + '</time>' + pic(r.image) + '<strong>' + title(r) + '</strong>',
              'row',
            ),
          )
          .join('') +
        '</div>'
      );
    }
    async function write(file, content) {
      const langs = locales
        .map(
          (v, i) =>
            '<a lang="' +
            v +
            '" href="../' +
            v +
            '/' +
            file +
            '">' +
            ['中', 'EN', '日'][i] +
            '</a>',
        )
        .join(' ');
      await fs.writeFile(
        path.join(d, decodeURIComponent(file)),
        '<!doctype html><html lang="' +
          l +
          '"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' +
          t[0] +
          '</title><link rel="stylesheet" href="../../study.css"><body class="' +
          mode +
          '"><header><a class="word" href="index.html">SCTA</a><nav><a href="index.html">' +
          t[6] +
          '</a><a href="archive.html">' +
          t[1] +
          '</a></nav><aside>' +
          langs +
          '</aside></header><main>' +
          content +
          '</main></body></html>',
      );
    }
    const home = {
      journal:
        '<section class="spread"><div><h1>' +
        t[10] +
        '<br>' +
        t[11] +
        '</h1><p>' +
        t[5] +
        '</p></div><figure>' +
        link(feature, pic('stage.webp') + '<figcaption>' + t[3] + ' · ' + t[4] + '</figcaption>') +
        '</figure></section><h2>' +
        t[2] +
        '</h2>' +
        rows(dates),
      stage:
        '<section class="bill">' +
        link(
          selected,
          pic(selected.image) +
            '<div><time>' +
            dt(selected) +
            '</time><h1>' +
            title(selected) +
            '</h1></div>',
        ) +
        '</section><h2>' +
        t[2] +
        '</h2>' +
        rows(dates),
      register:
        '<section class="ledger"><div><h1>' +
        t[0] +
        '</h1><p>' +
        t[5] +
        '</p><a href="archive.html">' +
        t[1] +
        '</a></div><section><h2>' +
        t[2] +
        '</h2>' +
        rows(dates) +
        '</section></section><h2>' +
        t[9] +
        '</h2>' +
        link(feature, pic('stage.webp', 'wide')),
    };
    await write('index.html', home[mode]);
    const years = [...new Set(records.map((r) => r.date.slice(0, 4)))];
    const grouped = years
      .map(
        (y) =>
          '<section id="y' +
          y +
          '"><h2>' +
          y +
          '</h2>' +
          rows(records.filter((r) => r.date.startsWith(y))) +
          '</section>',
      )
      .join('');
    await write(
      'archive.html',
      '<h1>' +
        t[1] +
        '</h1>' +
        (mode === 'stage'
          ? '<div class="wall">' +
            records
              .map((r) =>
                link(
                  r,
                  pic(r.image) + '<strong>' + title(r) + '</strong><time>' + dt(r) + '</time>',
                ),
              )
              .join('') +
            '</div>'
          : mode === 'register'
            ? '<div class="ledger"><nav>' +
              years.map((y) => '<a href="#y' + y + '">' + y + '</a>').join('') +
              '</nav><div>' +
              grouped +
              '</div></div>'
            : grouped),
    );
    for (const r of records) {
      const text =
        '<time>' + dt(r) + '</time><h1>' + title(r) + '</h1><p>' + esc(r.text[l][1]) + '</p>';
      const details = {
        journal:
          '<div class="spread detail"><figure>' +
          pic(r.image) +
          '</figure><article>' +
          text +
          '</article></div>',
        stage:
          '<section class="bill">' +
          pic(r.image) +
          '<div><h1>' +
          title(r) +
          '</h1></div></section><article><time>' +
          dt(r) +
          '</time><p>' +
          esc(r.text[l][1]) +
          '</p></article>',
        register:
          '<div class="folio"><aside>' +
          dt(r) +
          '</aside><article><h1>' +
          title(r) +
          '</h1><p>' +
          esc(r.text[l][1]) +
          '</p></article><figure>' +
          pic(r.image) +
          '</figure></div>',
      };
      await write(url(r), '<a class="back" href="archive.html">' + t[1] + '</a>' + details[mode]);
    }
  }
await fs.writeFile(
  path.join(output, 'index.html'),
  '<!doctype html><meta charset="utf-8"><title>SCTA · Three studies</title><h1>SCTA</h1>' +
    modes
      .map(
        (m) =>
          '<h2>' +
          m +
          '</h2>' +
          locales.map((l) => '<a href="' + m + '/' + l + '/index.html">' + l + '</a>').join(' · '),
      )
      .join(''),
);
