#!/usr/bin/env node
// Usage: node check-event-facts.cjs [checkout]
// Read only the public collections. Never open registration links or read inbox material.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createRequire } = require('node:module');
const root = path.resolve(process.argv[2] || '.');
const fromRepo = createRequire(path.join(root, 'package.json'));
const matter = fromRepo('gray-matter');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const json = file => JSON.parse(read(file));
const files = (directory, extension) => fs.readdirSync(path.join(root, directory), {withFileTypes:true})
  .filter(entry => entry.isFile() && entry.name.endsWith(extension)).map(entry => entry.name).sort();
const locales = ['zh','en','ja'];
const schools = json('content/schools/directory.json');
const schoolIds = new Set(schools.map(item => item.id));
const {series, events, addresses, publicationDates} = json('content/event-facts.json');
const activities = new Map();
const timeChanges = [];
const noPlace = [];
let localPosters = 0, notices = 0, imageReferences = 0, memberLinks = 0;
const translated = {en:0, ja:0};
const addressCoverage = {venue:0, campus:0, unspecified:0};

function translation(value, where) {
  assert(value && typeof value === 'object', where);
  for (const language of locales) assert(typeof value[language] === 'string' && value[language].trim(), where + '.' + language);
}
function exactDate(value, where) {
  assert(/^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}(?::\d{2})?\+08:00)?$/.test(value), where + ': expected a calendar day or explicit Shanghai time');
  assert(!Number.isNaN(Date.parse(value)), where);
  assert.equal(new Date(value.slice(0, 10)).toISOString().slice(0, 10), value.slice(0, 10), where + ': invalid calendar day');
}
for (const [id, title] of Object.entries(series)) translation(title, 'series.' + id);
for (const [id, location] of Object.entries(addresses)) {
  assert(['venue','campus'].includes(location.kind),id+': unknown address scope');
  translation(location.streetAddress,id+'.streetAddress');
  translation(location.placeName,id+'.placeName');
  const source=location.source;
  if (source.startsWith('/')) assert(fs.statSync(path.join(root,'public',source)).isFile(),id+': missing address evidence');
  else assert(new URL(source).protocol==='https:',id+': invalid address source');
}
for (const file of files('content/activities','.md')) {
  const doc = matter(read('content/activities/'+file));
  const slug = doc.data.slug ?? file.slice(0,-3);
  assert(!activities.has(slug), slug);
  activities.set(slug,doc);
  assert(doc.data.prominence === undefined || ['normal', 'featured'].includes(doc.data.prominence), slug + ': invalid poster prominence');
  if (doc.data.image?.startsWith('/')) {
    assert(fs.statSync(path.join(root,'public',doc.data.image)).isFile(), slug + ': missing poster');
    localPosters++;
  }
}
const noticeGroups = new Map();
for (const file of files('content/activity-announcements','.json')) {
  const slug = file.slice(0,-5), list = json('content/activity-announcements/'+file);
  assert(activities.has(slug), slug + ': orphan notices');
  const keyed = new Map(list.map(n => [n.date,n]));
  assert.equal(keyed.size,list.length,slug + ': duplicate notice key');
  noticeGroups.set(slug,keyed);
  notices += list.length;
  for (const n of list) {
    assert(!Number.isNaN(Date.parse(n.date)),slug + ': invalid publication date');
    for (const image of n.images ?? []) {
      imageReferences++;
      for(const asset of [image.src,image.originalSrc].filter(Boolean)) {
        assert(asset.startsWith('/') && fs.statSync(path.join(root,'public',asset)).isFile(), slug + ': missing notice image');
      }
    }
  }
  for (const locale of Object.keys(translated)) {
    const target = 'content/activity-announcements/'+locale+'/'+file;
    if (!fs.existsSync(path.join(root,target))) continue;
    for (const [id,entry] of Object.entries(json(target))) {
      const source = keyed.get(id);
      assert(source, target + ': unknown notice ' + id);
      assert(entry.title?.trim() && entry.body.length === source.body.length, target + ': incomplete notice ' + id);
      for (const key of ['links','images']) {
        assert.equal(entry[key]?.length ?? 0,source[key]?.length ?? 0,target + ': '+key+' labels for '+id);
      }
      translated[locale]++;
    }
  }
}
for (const [slug,record] of Object.entries(events)) {
  const doc = activities.get(slug);
  assert(doc, slug + ': facts without activity');
  assert(record.sources.length && new Set(record.sources).size===record.sources.length,slug + ': duplicate or missing sources');
  for (const source of record.sources) {
    if (source === 'article') continue;
    if (source === 'poster') { assert(doc.data.image,slug + ': poster evidence missing'); continue; }
    assert(noticeGroups.get(slug)?.has(source), slug + ': notice evidence missing '+source);
  }
  if(record.seriesId) assert(series[record.seriesId],slug + ': unknown series');
  if(record.posterNames) {
    assert(Array.isArray(record.posterNames) && record.posterNames.every(name => typeof name === 'string' && name.trim()), slug + ': invalid poster names');
    assert(record.sources.includes('poster'), slug + ': poster names require poster evidence');
  }
  for(const id of record.memberIds ?? []) { assert(schoolIds.has(id),slug+': unknown member '+id);memberLinks++; }
  for (const key of ['summary','venue','note']) if(record[key]) translation(record[key],slug+'.'+key);
  for(const organizer of record.organizers ?? []) translation(organizer,slug+'.organizers');
  const day = typeof doc.data.date === 'string' ? doc.data.date : doc.data.date.toISOString().slice(0,10);
  const start = record.startDate ?? day;
  exactDate(start,slug);
  if(record.startDate && start!==day) timeChanges.push({slug,original:day,published:start});
  if(!record.venue) noPlace.push(slug);
  if (record.addressId) {
    assert(record.venue && addresses[record.addressId],slug+': unknown address or event venue');
    addressCoverage[addresses[record.addressId].kind]++;
  } else addressCoverage.unspecified++;
  if(record.endDate) {exactDate(record.endDate,slug);assert(start < record.endDate,slug+': end before start');}
  if(record.doorTime) {exactDate(record.doorTime,slug);assert(record.doorTime<=start,slug+': doors after start');}
  if(record.previousStartDate) {exactDate(record.previousStartDate,slug);assert(start!==record.previousStartDate,slug+': duplicate dates');}
  if(record.participation) {
    const href=record.participation.href;
    translation(record.participation.label,slug+'.participation');
    if(href.startsWith('#')) assert(/^#[a-z][a-z0-9-]+$/.test(href),slug+': invalid participation anchor');
    else assert(doc.content.includes(href) || [...(noticeGroups.get(slug)?.values() ?? [])].some(notice => notice.links?.some(link => link.href === href)), slug+': unreferenced participation action');
  }
}
for (const [slug, date] of Object.entries(publicationDates)) {
  assert(activities.has(slug), slug + ': publication date has no public activity');
  exactDate(date, slug + '.publicationDate');
}
const catalogs = Object.fromEntries(locales.map(locale => [locale, json('content/schools/' + locale + '.json')]));
for (const school of schools) {
  assert(school.kind === undefined || school.kind === 'joint', school.id + ': unrecognized directory entry type');
  assert.equal(new Set(school.groups.map(group => group.key)).size, school.groups.length, school.id + ': duplicate group');
  for (const group of school.groups) {
    assert(['campus', 'event'].includes(group.kind), school.id + ': unrecognized group role');
    assert(catalogs.zh[school.id].groups?.[group.key]?.name, school.id + ': group missing original description');
  }
}
const suppressed = schools.find(school => school.id === 'shanghaitech').groups.find(group => /^█+$/.test(group.key));
if (suppressed) {
  for (const locale of locales) {
    const publicText=catalogs[locale].shanghaitech.groups[suppressed.key].description;
    assert(!/\d{5,}/.test(publicText), 'Personal contact in restricted ShanghaiTech entry');
  }
}
const hasTranslation=locale => files('content/activities/'+locale,'.md').length;
const totals={activities:activities.size,series:Object.keys(series).length,memberDirectoryEntries:schools.length,memberLinks,
  localEventPosters:localPosters,noticeFiles:noticeGroups.size,notices,noticeImageReferences:imageReferences,
  activityTranslations:{en:hasTranslation('en'),ja:hasTranslation('ja')},noticeTranslations:translated,addressCoverage};
console.log(JSON.stringify({totals,changesToRecordedStart:timeChanges,venueUnspecified:noPlace,
  activitiesWithoutAdditionalFacts:[...activities.keys()].filter(slug=>!events[slug])},null,2));
