import assert from 'node:assert/strict';
import { readFile, readdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import matter from 'gray-matter';
import { activitySourceDate } from '../src/lib/activity-source.mjs';

const readJson = async (file) => JSON.parse(await readFile(file, 'utf8'));
const [geometry, facts, schoolCopy, names] = await Promise.all([
  readJson('content/estuary-geometry.json'),
  readJson('content/event-facts.json'),
  readJson('content/schools/zh.json'),
  readdir('content/activities'),
]);
const { otherSchools, events: placements, ...field } = geometry;
const labels = { ...otherSchools, ...Object.fromEntries(Object.entries(schoolCopy).map(([id, school]) => [id, school.name])) };
const schools = Object.fromEntries(field.campuses.map(({ school }) => {
  assert(labels[school], 'Estuary campus lacks a school name: ' + school);
  return [school, { name: labels[school] }];
}));
const documents = new Map(await Promise.all(names.filter(name => name.endsWith('.md')).map(async name => {
  const document = matter(await readFile(path.join('content/activities', name), 'utf8'));
  return [document.data.slug ?? name.slice(0, -3), document];
})));
const seen = new Set();
const events = placements.flatMap((placement) => {
  const { id, x, y, schools: visualSchools } = placement;
  assert(!seen.has(id), 'Duplicate estuary placement for ' + id);
  seen.add(id);
  const document = documents.get(id);
  if (!document) return [];
  assert(Number.isFinite(x) && Number.isFinite(y), 'Invalid placement for ' + id);
  assert(visualSchools.every(school => schools[school]), 'Invalid geographic school reference in ' + id);
  const record = Object.hasOwn(facts.events, id) ? facts.events[id] : undefined;
  return [{
    ...placement,
    title: document.data.title,
    date: activitySourceDate(document, record?.startDate).slice(0, 10),
    url: 'https://www.scta.cc/activities/' + encodeURIComponent(id),
  }];
});
const [fieldBytes, dollBytes] = await Promise.all([
  readFile('public/estuary-field/field.bin'),
  readFile('public/estuary-field/doll.bin'),
]);
assert.equal(fieldBytes.length, field.meta.stride * field.meta.count, 'Estuary point bytes disagree with geometry header');
assert.equal(dollBytes.length, fieldBytes.length, 'Doll and estuary must have matching point counts');
await writeFile('public/estuary-field/field.json', JSON.stringify({ ...field, schools, events }) + '\n');
console.log(`Generated estuary field with ${field.campuses.length} campus placements and ${events.length} published events`);
