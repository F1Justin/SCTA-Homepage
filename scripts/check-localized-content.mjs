import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import matter from 'gray-matter';
import { unified } from 'unified';
import remarkParse from 'remark-parse';
import remarkRehype from 'remark-rehype';
import rehypeRaw from 'rehype-raw';
import { categoryId } from '../src/i18n/categories.ts';
import { blueprintSectionId } from '../src/i18n/blueprint-sections.ts';
import { routing } from '../src/i18n/routing.ts';

const root = fileURLToPath(new URL('../', import.meta.url));
const translations = routing.locales.filter(locale => locale !== routing.defaultLocale);
const markdown = unified().use(remarkParse).use(remarkRehype, { allowDangerousHtml: true }).use(rehypeRaw).freeze();

function read(file, parse) {
  try {
    return parse(readFileSync(path.join(root, file), 'utf8'));
  } catch (error) {
    throw new Error(file + ': ' + error.message);
  }
}

function filesIn(directory, extension) {
  return readdirSync(path.join(root, directory), { withFileTypes: true })
    .filter(entry => entry.isFile() && entry.name.endsWith(extension))
    .map(entry => entry.name).sort();
}

function sameKeys(actual, expected, where) {
  const keys = new Set(actual);
  const wanted = new Set(expected);
  assert.equal(wanted.size, expected.length, where + ': duplicate identifier in the source');
  const missing = expected.filter(key => !keys.has(key));
  const extra = actual.filter(key => !wanted.has(key));
  const issues = [...missing.map(key => 'missing ' + key), ...extra.map(key => 'unexpected ' + key)];
  assert.equal(issues.length, 0, where + ': ' + issues.join(', '));
}

function checkFiles(directory, extension) {
  const names = filesIn(directory, extension);
  for (const locale of translations) {
    const target = path.join(directory, locale);
    sameKeys(filesIn(target, extension), names, target);
  }
  return names;
}

function text(value, where) {
  assert(typeof value === 'string' && value.trim(), where + ': expected nonempty text');
}

function record(value, where) {
  assert(value && typeof value === 'object' && !Array.isArray(value), where + ': expected an object');
  return value;
}

function textList(values, count, where) {
  assert(Array.isArray(values), where + ': expected an array');
  assert.equal(values.length, count, where + ': expected ' + count + ' entries, found ' + values.length);
  values.forEach((value, i) => text(value, where + '[' + i + ']'));
}

function visibleText(node) {
  if (node.type === 'text') return node.value;
  if (node.tagName === 'img') return node.properties.alt ?? '';
  return (node.children ?? []).map(visibleText).join('');
}

const structuralTags = new Set('h1 h2 h3 h4 h5 h6 blockquote pre table thead tbody tfoot tr th td figure figcaption details summary a img picture source audio video iframe'.split(' '));

// Older posts mix Markdown lists with hand-numbered lines in a single paragraph.
const numberedLine = /^\s*(?:[一二三四五六七八九十百]+、|\d+[.)、]\s+|[0-9]\uFE0F?\u20E3)/u;

function articleShape(content, file, blueprint) {
  const tree = markdown.runSync(markdown.parse(content));
  text(visibleText(tree), file + ': body');
  const elements = [];
  let paragraphs = 0;
  function visit(node, parent) {
    if (node.type === 'text') {
      // Some archived forms and ticket URLs were printed as plain text.
      for (const match of node.value.matchAll(/https?:\/\/[\w./%?#&=+~:@-]+/g)) {
        elements.push({ key: 'URL ' + match[0].replace(/\.+$/, ''), label: true });
      }
    }
    const tag = node.tagName;
    if (tag === 'p' || (tag === 'li' && !node.children.some(child => child.tagName === 'p'))) {
      const lines = visibleText(node).split('\n').filter(line => line.trim());
      const numbered = lines.filter(line => numberedLine.test(line)).length;
      paragraphs += Math.max(1, numbered + Number(numbered < lines.length));
    }
    if (structuralTags.has(tag) || (blueprint && ['ol', 'ul', 'li'].includes(tag))) {
      parent = parent + '/' + tag;
      const props = node.properties;
      let key = parent;
      for (const attr of ['href', 'src', 'srcSet', 'width', 'height', 'colSpan', 'rowSpan']) {
        if (props[attr] != null) key += ' ' + attr + '=' + props[attr];
      }
      if (blueprint && tag === 'h2') {
        const heading = visibleText(node).trim();
        const section = blueprintSectionId(heading);
        assert(section, file + ': unrecognized blueprint section "' + heading + '"');
        key += ' ' + section;
      }
      elements.push({ key, label: Boolean(visibleText(node).trim()) });
    }
    for (const child of node.children ?? []) visit(child, parent);
  }
  visit(tree, '');
  return { elements, paragraphs };
}

function compareArticles(source, translated, file) {
  const count = Math.max(source.elements.length, translated.elements.length);
  for (let index = 0; index < count; index++) {
    const expected = source.elements[index];
    const actual = translated.elements[index];
    const where = file + ': body element ' + (index + 1);
    assert.equal(actual?.key, expected?.key, where + ': expected ' + (expected?.key ?? 'end of article') + ', found ' + (actual?.key ?? 'end of article'));
    assert(!expected?.label || actual.label, where + ' (' + actual.key + '): missing text or image alt');
  }
  assert.equal(translated.paragraphs, source.paragraphs, file + ': expected ' + source.paragraphs + ' prose blocks, found ' + translated.paragraphs);
}

function checkBlueprintFields(original, copy, file) {
  const keys = ['summary', 'durationPerRound', 'participantCriteria', 'hardwareRequirements',
    'softwareRequirements', 'materialsNeeded', 'rewardSuggestion', 'rounds', 'participantsPerRound'];
  for (const key of keys) {
    const value = original[key];
    if (value == null || value === '') continue;
    // The loader shares numeric participant/round counts; prose ranges and units need a translation.
    if (['rounds', 'participantsPerRound'].includes(key) && /^\d+$/.test(String(value))) continue;
    if (Array.isArray(value)) {
      if (value.length) textList(copy[key], value.length, file + ': ' + key);
    } else {
      text(copy[key], file + ': ' + key);
    }
  }
}

function checkArticles(type, dictionaries) {
  const directory = 'content/' + type;
  const blueprint = type === 'blueprints';
  const names = checkFiles(directory, '.md');
  const slugs = new Set();
  for (const name of names) {
    const sourceFile = path.join(directory, name);
    const source = read(sourceFile, matter);
    const slug = source.data.slug ?? path.basename(name, '.md');
    assert(!slugs.has(slug), sourceFile + ': duplicate slug ' + slug);
    slugs.add(slug);
    text(source.data.title, sourceFile + ': title');
    for (const value of [source.data.category].flat().filter(Boolean)) {
      let id;
      try { id = categoryId(value); } catch (error) { throw new Error(sourceFile + ': ' + error.message); }
      for (const [locale, dictionary] of dictionaries) {
        assert(dictionary.has('categories.' + id), 'messages/' + locale + '.json: missing category ' + id + ' used by ' + sourceFile);
      }
    }
    const originalShape = articleShape(source.content, sourceFile, blueprint);
    for (const locale of translations) {
      const file = path.join(directory, locale, name);
      const copy = read(file, matter);
      text(copy.data.title, file + ': title');
      if (blueprint) checkBlueprintFields(source.data, copy.data, file);
      compareArticles(originalShape, articleShape(copy.content, file, blueprint), file);
    }
  }
  return slugs;
}

function checkNotices(activitySlugs) {
  const directory = 'content/activity-announcements';
  let count = 0;
  for (const name of checkFiles(directory, '.json')) {
    const sourceFile = path.join(directory, name);
    assert(activitySlugs.has(path.basename(name, '.json')), sourceFile + ': no matching activity slug');
    const notices = read(sourceFile, JSON.parse);
    assert(Array.isArray(notices), sourceFile + ': expected an array of announcements');
    const dates = notices.map(notice => notice.date);
    for (const [i, notice] of notices.entries()) {
      const where = sourceFile + ': announcement[' + i + ']';
      text(notice.date, where + '.date');
      text(notice.title, where + '.title');
      assert(Array.isArray(notice.body) && notice.body.length, where + '.body: expected paragraphs');
      textList(notice.body, notice.body.length, where + '.body');
      for (const [key, field] of [['links', 'label'], ['images', 'alt']]) {
        if (notice[key] == null) continue;
        assert(Array.isArray(notice[key]), where + '.' + key + ': expected an array');
        notice[key].forEach((item, j) => text(item[field], where + '.' + key + '[' + j + '].' + field));
      }
    }
    for (const locale of translations) {
      const file = path.join(directory, locale, name);
      const catalog = record(read(file, JSON.parse), file);
      sameKeys(Object.keys(catalog), dates, file);
      for (const notice of notices) {
        const where = file + ': ' + notice.date;
        const copy = record(catalog[notice.date], where);
        const fields = ['body', 'links', 'images'].filter(key => notice[key] != null);
        sameKeys(Object.keys(copy), ['title', ...fields], where);
        text(copy.title, where + '.title');
        for (const key of fields) textList(copy[key], notice[key].length, where + '.' + key);
      }
    }
    count += notices.length;
  }
  return count;
}

function checkSchools() {
  const directory = 'content/schools';
  const sourceFile = directory + '/directory.json';
  const schools = read(sourceFile, JSON.parse);
  assert(Array.isArray(schools), sourceFile + ': expected a school directory');
  for (const [i, school] of schools.entries()) {
    text(school.id, sourceFile + '[' + i + '].id');
    assert(Array.isArray(school.groups), sourceFile + ': ' + school.id + '.groups: expected listed public groups');
    school.groups.forEach((group, j) => text(group.key, sourceFile + ': ' + school.id + '.groups[' + j + '].key'));
  }
  for (const locale of routing.locales) {
    const file = directory + '/' + locale + '.json';
    const copy = record(read(file, JSON.parse), file);
    sameKeys(Object.keys(copy), schools.map(school => school.id), file);
    for (const { id, groups } of schools) {
      const where = file + ': ' + id;
      const school = record(copy[id], where);
      text(school.name, where + '.name');
      const entries = record(school.groups ?? {}, where + '.groups');
      sameKeys(Object.keys(entries), groups.map(group => group.key), where + '.groups');
      for (const { key: group } of groups) {
        const label = where + '.groups.' + group;
        const entry = record(entries[group], label);
        text(entry.name, label + '.name');
        text(entry.description, label + '.description');
      }
    }
  }
  return schools.length;
}

export function checkLocalizedContent(dictionaries) {
  const activities = checkArticles('activities', dictionaries);
  const blueprints = checkArticles('blueprints', dictionaries);
  return { activities: activities.size, blueprints: blueprints.size, notices: checkNotices(activities), schools: checkSchools() };
}
