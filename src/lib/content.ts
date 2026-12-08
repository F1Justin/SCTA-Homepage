import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { cache } from 'react';
import matter from 'gray-matter';
import { unified } from 'unified';
import remarkParse from 'remark-parse';
import remarkRehype from 'remark-rehype';
import rehypeRaw from 'rehype-raw';
import rehypeSanitize from 'rehype-sanitize';
import rehypeStringify from 'rehype-stringify';
import type { Root, Element, ElementContent, Text } from 'hast';
import { getTranslations } from 'next-intl/server';
import { parseActivityDate } from '@/i18n/activity-date';
import { blueprintSectionId } from '@/i18n/blueprint-sections';
import { categoryId } from '@/i18n/categories';
import { decodeRouteSegment } from '@/i18n/route-locale';
import { routing, type Locale } from '@/i18n/routing';
import type { Activity, ActivitySummary, Blueprint, BlueprintSummary } from '@/types/content';
import { readActivityPoster } from './posters';
import { getEventFacts } from './event-facts';
import { activitySourceDate, posterProminence } from './activity-source.mjs';

function linkifyText(node: Text): ElementContent[] {
  const parts: ElementContent[] = [];
  let from = 0;
  for (const match of Array.from(node.value.matchAll(/https?:\/\/[^\s<>"'，。；！？（）【】「」]+/g))) {
    let href = match[0].replace(/[.,;:!?]+$/, '');
    while (href.endsWith(')') && href.split(')').length > href.split('(').length) href = href.slice(0, -1);
    if (!URL.canParse(href)) continue;
    const offset = match.index!;
    if (offset > from) parts.push({ type: 'text', value: node.value.slice(from, offset) });
    parts.push({ type: 'element', tagName: 'a', properties: { href }, children: [{ type: 'text', value: href }] });
    from = offset + href.length;
  }
  if (!parts.length) return [node];
  if (from < node.value.length) parts.push({ type: 'text', value: node.value.slice(from) });
  return parts;
}

function prepareArticleMarkup() {
  return (tree: Root) => {
    let followsSourceTitle = false;
    function adjust(parent: Root | Element) {
      for (const node of parent.children) {
        if (node.type !== 'element') continue;
        if (node.tagName === 'h1') followsSourceTitle = true;
        if (followsSourceTitle && /^h[1-5]$/.test(node.tagName)) {
          node.tagName = 'h' + (Number(node.tagName.slice(1)) + 1);
        }
        if (node.tagName === 'a' && node.properties.target === '_blank') {
          node.properties.rel = ['noopener', 'noreferrer'];
        }
        if (['a', 'pre', 'code', 'script', 'style', 'textarea'].includes(node.tagName)) continue;
        adjust(node);
        node.children = node.children.flatMap(child => child.type === 'text' ? linkifyText(child) : [child]);
      }
    }
    adjust(tree);
  };
}

const processor = unified()
  .use(remarkParse)
  .use(remarkRehype, { allowDangerousHtml: true })
  .use(rehypeRaw)
  .use(prepareArticleMarkup)
  .use(rehypeSanitize, {
    tagNames: [
      'p', 'br', 'hr', 'span', 'a', 'em', 'strong', 'b', 'i', 'del', 's', 'sup', 'sub',
      'blockquote', 'ul', 'ol', 'li', 'pre', 'code', 'h2', 'h3', 'h4', 'h5', 'h6',
      'table', 'thead', 'tbody', 'tfoot', 'tr', 'th', 'td',
      'figure', 'figcaption', 'img', 'details', 'summary', 'time',
    ],
    attributes: {
      '*': ['lang', 'title'],
      a: ['href', ['target', '_blank'], ['rel', 'noopener', 'noreferrer']],
      img: ['src', 'alt', 'width', 'height', ['loading', 'lazy', 'eager'], ['decoding', 'async', 'sync']],
      h2: [['id', /^section-\d+$/]],
      h3: [['id', /^section-\d+$/]],
      ol: ['start'],
      td: ['colSpan', 'rowSpan'],
      th: ['colSpan', 'rowSpan', 'scope'],
      details: ['open'],
      time: ['dateTime'],
    },
    protocols: { href: ['http', 'https', 'mailto'], src: ['https'] },
    clobber: [],
    strip: ['script', 'style', 'iframe', 'object', 'embed'],
  })
  .use(rehypeStringify)
  .freeze();

async function markdownToHtml(markdown: string) {
  return (await processor.process(markdown)).toString();
}

function once<T>(load: () => Promise<T>) {
  let pending: Promise<T> | undefined;
  return () => pending ??= load().catch(error => {
    pending = undefined;
    throw error;
  });
}

function contentCache<T>(load: () => Promise<T>) {
  return process.env.NODE_ENV === 'production' ? once(load) : cache(load);
}

function localizedCache<T>(load: (locale: Locale) => Promise<T>) {
  const entries = new Map(routing.locales.map(locale => [locale, contentCache(() => load(locale))]));
  return (locale: Locale) => entries.get(locale)!();
}

type Document = matter.GrayMatterFile<string>;
const blueprintText = ['summary', 'durationPerRound', 'participantCriteria', 'hardwareRequirements', 'softwareRequirements', 'materialsNeeded', 'rewardSuggestion'] as const;

async function localizeDocument(root: string, file: string, locale: Locale, original: Document, isBlueprint: boolean) {
  const fallback = { document: original, contentLocale: routing.defaultLocale };
  if (locale === routing.defaultLocale) return fallback;
  let translated: Document;
  try {
    translated = matter(await readFile(path.join(root, locale, file), 'utf8'));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return fallback;
    throw error;
  }
  if (typeof translated.data.title !== 'string' || !translated.data.title.trim() || (original.content.trim() && !translated.content.trim())) return fallback;
  if (isBlueprint) {
    const sections = splitBlueprintSections(translated.content);
    const originalSections = Object.keys(splitBlueprintSections(original.content)) as (keyof Blueprint['sections'])[];
    if (originalSections.some(section => !sections[section])) return fallback;
    for (const key of blueprintText) {
      const source = original.data[key];
      if (source == null || source === '') continue;
      const value = translated.data[key];
      if (Array.isArray(source)) {
        if (!Array.isArray(value) || value.length !== source.length || !value.every(item => typeof item === 'string' && item.trim())) return fallback;
      } else if (value == null || String(value).trim() === '') return fallback;
    }
  }
  return { document: translated, contentLocale: locale };
}

async function readCollection(directory: string) {
  const root = path.join(process.cwd(), 'content', directory);
  const files = await readdir(root).catch(error => {
    if (error.code === 'ENOENT') return [] as string[];
    throw error;
  });

  const records = await Promise.all(files.filter(file => file.endsWith('.md')).map(async file => {
    const source = matter(await readFile(path.join(root, file), 'utf8'));
    const slug: string = source.data.slug || path.basename(file, '.md');
    const translate = (locale: Locale) => localizeDocument(root, file, locale, source, directory === 'blueprints');
    return { slug, source, translate };
  }));
  if (new Set(records.map(record => record.slug)).size !== records.length) {
    throw new Error('Duplicate slugs in content/' + directory);
  }
  return records;
}

const activitySources = contentCache(async () => {
  const records = await readCollection('activities');
  const posters = new Map<string, ReturnType<typeof readActivityPoster>>();
  return records.map(({ slug, source, translate }) => {
    const { data } = source;
    const image = String(data.image ?? '');
    const width = Number(data.imageWidth);
    const height = Number(data.imageHeight);
    const posterKey = JSON.stringify([image, width, height]);
    const getPoster = () => {
      let poster = posters.get(posterKey);
      if (!poster) {
        poster = readActivityPoster(image, width, height);
        posters.set(posterKey, poster);
      }
      return poster;
    };
    const facts = getEventFacts(slug, routing.defaultLocale);
    const date = activitySourceDate(source, facts.startDate);
    const originalTitle = String(data.title).trim();
    const category = data.category ? categoryId(data.category) : null;
    const prominence = posterProminence(data.prominence, facts.seriesId, originalTitle);
    return { slug, originalTitle, translate, date, timestamp: parseActivityDate(date).getTime(), category, prominence, getPoster };
  }).sort((a, b) => b.timestamp - a.timestamp);
});

const getActivityIndex = localizedCache(async locale => {
  const [sources, t] = await Promise.all([activitySources(), getTranslations({ locale, namespace: 'categories' })]);
  const records = await Promise.all(sources.map(async ({ slug, originalTitle, translate, date, category, prominence, getPoster }) => {
    const { document: { data, content }, contentLocale } = await translate(locale);
    const editorial = getEventFacts(slug, locale).summary;
    const getBody = once(async () => {
      const contentHtml = await markdownToHtml(content);
      const text = contentHtml.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
      return { contentHtml, description: editorial || text.slice(0, 160), preview: editorial || text.slice(0, 120) };
    });
    const summary = { slug, originalTitle, title: String(data.title).trim(), contentLocale, date, prominence, category: category && { id: category, label: t(category) } };
    return { summary, editorial, getPoster, getBody };
  }));
  return { records, bySlug: new Map(records.map(record => [record.summary.slug, record])) };
});

export async function getActivitySummaries(locale: Locale, limit?: number): Promise<ActivitySummary[]> {
  const { records } = await getActivityIndex(locale);
  return Promise.all(records.slice(0, limit).map(async ({ summary, editorial, getPoster, getBody }) => {
    const [poster, preview] = await Promise.all([getPoster(), editorial ?? getBody().then(body => body.preview)]);
    return { ...summary, poster, preview };
  }));
}

export async function getActivityBySlug(slug: string, locale: Locale): Promise<Activity | null> {
  const { bySlug } = await getActivityIndex(locale);
  const entry = bySlug.get(slug) ?? bySlug.get(decodeRouteSegment(slug));
  if (!entry) return null;

  const [poster, { contentHtml, description }] = await Promise.all([entry.getPoster(), entry.getBody()]);
  return { ...entry.summary, poster, contentHtml, description };
}

export async function getAllActivitySlugs() {
  return (await activitySources()).map(({ slug }) => slug);
}

function splitBlueprintSections(content: string) {
  const sections: Blueprint['sections'] = {};
  const headings = Array.from(content.matchAll(/^## (.+)$/gm));
  headings.forEach((heading, index) => {
    const section = blueprintSectionId(heading[1].trim());
    if (section) sections[section] = content.slice(heading.index + heading[0].length, headings[index + 1]?.index).trim();
  });
  return sections;
}

const blueprintSources = contentCache(() => readCollection('blueprints'));
const getBlueprintIndex = localizedCache(async locale => {
  const [sources, t] = await Promise.all([blueprintSources(), getTranslations({ locale, namespace: 'categories' })]);
  const records = await Promise.all(sources.map(async ({ slug, source, translate }) => {
    const shared = source.data;
    const { document: { data, content }, contentLocale } = await translate(locale);
    const categories: string[] = Array.isArray(shared.category) ? shared.category : [shared.category].filter(Boolean);
    const participants = data.participantsPerRound ?? shared.participantsPerRound;
    const summary: BlueprintSummary = {
      slug,
      title: String(data.title).trim(),
      originalTitle: String(shared.title).trim(),
      contentLocale,
      category: categories.map(name => {
        const id = categoryId(name);
        return { id, label: t(id) };
      }),
      summary: data.summary ?? '',
      coverImage: shared.coverImage ?? '',
      durationPerRound: data.durationPerRound,
      participantsPerRound: participants == null ? undefined : String(participants),
    };
    const getArticle = once(async (): Promise<Blueprint> => {
      const parts = splitBlueprintSections(content);
      const [rules, procedure, tips] = await Promise.all([
        parts.rules && markdownToHtml(parts.rules),
        parts.procedure && markdownToHtml(parts.procedure),
        parts.tips && markdownToHtml(parts.tips),
      ]);
      return {
        ...summary,
        rounds: data.rounds ?? shared.rounds,
        participantCriteria: data.participantCriteria,
        hardwareRequirements: data.hardwareRequirements,
        softwareRequirements: data.softwareRequirements,
        materialsNeeded: data.materialsNeeded,
        rewardSuggestion: data.rewardSuggestion,
        sections: { rules, procedure, tips },
      };
    });
    return { summary, getArticle };
  }));
  return {
    summaries: records.map(record => record.summary).sort((a, b) => a.title.localeCompare(b.title, locale)),
    bySlug: new Map(records.map(record => [record.summary.slug, record])),
  };
});

export async function getBlueprintSummaries(locale: Locale) {
  return (await getBlueprintIndex(locale)).summaries;
}

export async function getBlueprintBySlug(slug: string, locale: Locale) {
  const { bySlug } = await getBlueprintIndex(locale);
  const entry = bySlug.get(slug) ?? bySlug.get(decodeRouteSegment(slug));
  return entry ? entry.getArticle() : null;
}

export async function getAllBlueprintSlugs() {
  return (await blueprintSources()).map(({ slug }) => slug);
}
