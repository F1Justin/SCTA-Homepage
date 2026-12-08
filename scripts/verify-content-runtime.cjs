#!/usr/bin/env node
/* Run with Node 24+ and the checkout's installed dependencies.
   Uses the exported loaders, the real Markdown parser, local assets and the official dictionaries.
   Only next-intl's request-scoped translation lookup is replaced in this isolated Node process. */
'use strict';
process.env.NODE_ENV = 'production';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const Module = require('node:module');
const root = path.resolve(process.argv[2] || '.');
const scoped = Module.createRequire(path.join(root, 'package.json'));
const ts = scoped('typescript');
const matter = scoped('gray-matter');
const originalLoad = Module._load;
const originalResolve = Module._resolveFilename;
Module._resolveFilename = function (id, ...args) {
  return originalResolve.call(this, id.startsWith('@/') ? path.join(root,'src',id.slice(2)) : id, ...args);
};
Module._load = function (id,...args) {
  if (id==='next-intl/server') return {
    getTranslations: async ({locale,namespace}) => key => scoped('./messages/'+locale+'.json')[namespace][key]
  };
  return originalLoad.call(this,id,...args);
};
require.extensions['.ts'] = function (module,filename) {
  const source = fs.readFileSync(filename,'utf8');
  const output = ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText;
  module._compile(output,filename);
};
const fixture = fs.mkdtempSync(path.join(os.tmpdir(),'scta-content-verification-'));
const oldWorkingDirectory=process.cwd();
function write(relative, value) {
  const dest=path.join(fixture,relative);
  fs.mkdirSync(path.dirname(dest),{recursive:true});
  fs.writeFileSync(dest,value);
}
function copy(relative) {
  const bytes=fs.readFileSync(path.join(root,relative));
  write(relative,bytes);
  return bytes.toString();
}
function assertLocale(entity, expected) { assert.equal(entity.contentLocale,expected); return entity; }

async function run() {
  const concert='live-東方光華語-02';
  const concertArt=matter(copy('content/activities/'+concert+'.md')).data.image;
  copy('public'+concertArt);
  for(const language of ['en','ja']) copy('content/activities/'+language+'/'+concert+'.md');
  const fixtureSlug='missing-translation-fixture';
  const originalBody='原文保留的一段。';
  write('content/activities/'+fixtureSlug+'.md','---\ntitle: 測試文件\ndate: 2026-12-01\n---\n'+originalBody+
    '\n\nhttps://example.org/archive（原出处）\n\n# 原标题\n\n<h2 id="section-1">次级标题</h2>\n\n'+
    '<figure><a href="/fixture.webp" target="_blank"><img src="/fixture.webp" alt="作品" width="12" height="20" loading="lazy"></a></figure>\n\n'+
    '<script>/* fixture marker */</script><a id="main" href="#section-1">回到小节</a>\n');
  write('content/activities/ja/'+fixtureSlug+'.md','---\ntitle: テスト\n---\n');
  for (const language of ['','ja/']) copy('content/blueprints/'+language+'你比我猜.md');
  const blueprint=matter(fs.readFileSync(path.join(root,'content/blueprints/en/你比我猜.md'),'utf8'));
  delete blueprint.data.hardwareRequirements;
  write('content/blueprints/en/你比我猜.md',matter.stringify(blueprint.content,blueprint.data));
  const noticesPath='content/activity-announcements/lingang-th03.json';
  const originalNotices=JSON.parse(copy(noticesPath)).sort((a,b)=>b.date.localeCompare(a.date));
  const translationPath='content/activity-announcements/en/lingang-th03.json';
  const translated=JSON.parse(fs.readFileSync(path.join(root,translationPath),'utf8'));
  const illustrated=originalNotices.find(n=>n.images?.length===2 && n.links?.length);
  const others=originalNotices.filter(n=>n!==illustrated);
  delete translated[illustrated.date].images;
  delete translated[others[0].date];
  write(translationPath,JSON.stringify(translated));
  const schoolsEnglish=scoped('./content/schools/en.json');
  const firstGroup=Object.keys(schoolsEnglish.fudan.groups)[0];
  delete schoolsEnglish.fudan.groups[firstGroup];
  delete schoolsEnglish.sjtu;
  process.chdir(fixture);
  const content=scoped('./src/lib/content.ts');
  const {getActivityAnnouncements}=scoped('./src/lib/activity-announcements.ts');
  const {getSchools}=scoped('./src/data/schools.ts');
  const {getEventFacts}=scoped('./src/lib/event-facts.ts');

  for (const [locale,heading] of Object.entries({zh:'live概况',en:'Concert details',ja:'ライブ概要'})) {
    const event=assertLocale(await content.getActivityBySlug(concert,locale),locale);
    assert(!/<h1\b/.test(event.contentHtml));
    assert(event.contentHtml.includes('<h2>'+heading+'</h2>'));
    assert.equal(event.originalTitle,'LIVE | 東方光華語 02');
  }
  for (const language of ['en','ja']) {
    const event=assertLocale(await content.getActivityBySlug(fixtureSlug,language),'zh');
    assert.equal(event.date,'2026-12-01');
    assert(event.contentHtml.includes(originalBody));
    assert(event.contentHtml.includes('<h2>原标题</h2>') && event.contentHtml.includes('<h3 id="section-1">次级标题</h3>'));
    assert(event.contentHtml.includes('height="20" loading="lazy"'));
    assert(event.contentHtml.includes('rel="noopener noreferrer"'));
    assert(!event.contentHtml.includes('fixture marker') && !event.contentHtml.includes('id="main"'));
    assert(event.contentHtml.includes('<a href="https://example.org/archive">https://example.org/archive</a>（原出处）'));
    const summaries=await content.getActivitySummaries(language);
    assertLocale(summaries.find(e=>e.slug===fixtureSlug),'zh');
  }
  assert.equal(await content.getActivityBySlug('absent','en'),null);
  assert.equal((await content.getActivityBySlug(encodeURIComponent(concert),'en')).slug,concert);
  const guide=assertLocale(await content.getBlueprintBySlug('你比我猜','en'),'zh');
  assert(guide.sections.rules.includes('屏幕'));
  assert((await content.getBlueprintBySlug('你比我猜','ja')).sections.rules.includes('キャラクター'));
  assertLocale((await content.getBlueprintSummaries('en'))[0],'zh');

  const en=await getActivityAnnouncements('lingang-th03','en');
  const signed=en.find(n=>n.date===illustrated.date);
  assertLocale(signed,'zh');assert.deepEqual(signed.images,illustrated.images);assert.deepEqual(signed.links,illustrated.links);
  assertLocale(en.find(n=>n.date===others[0].date),'zh');
  const intact=assertLocale(en.find(n=>n.date===others[1].date),'en');
  assert.deepEqual(intact.original,others[1]);
  assert((await getActivityAnnouncements('lingang-th03','ja')).every(n=>n.contentLocale==='zh'));
  assert.deepEqual(await getActivityAnnouncements('no-notices','en'),[]);
  const schools=getSchools('en');
  assertLocale(schools.find(s=>s.id==='sjtu'),'zh');
  assertLocale(schools.find(s=>s.id==='fudan').groups.find(g=>g.number===firstGroup),'zh');
  assert.equal(schools.find(s=>s.id==='shanghaitech').groups[0].number,'');
  assert(schools.some(s => s.logo.includes('%26') && !s.logo.includes('&')));
  for (const locale of ['zh','en','ja']) {
    const group=getSchools(locale).find(s=>s.id==='shanghaitech').groups[0];
    assert(!/\d{5,}/.test(group.description));
    assert(getEventFacts('lingang-th03',locale).summary);
    assert.equal(getEventFacts('lingang-th03',locale).participation.href,'#visit');
    assert.equal(getEventFacts('东方雪华祭',locale).participation.href,'#section-1');
    const campus=getEventFacts('lingang-th03',locale).address;
    assert(campus.kind==='campus' && campus.streetAddress.includes('1550') && campus.placeName && campus.addressCountry==='CN' && campus.source.startsWith('https://'));
    const venue=getEventFacts('东方雪华祭',locale).address;
    assert(venue.kind==='venue' && venue.streetAddress.includes('58') && venue.placeName);
  }
  assert.equal(getEventFacts('民俗幻想乡上海海关学院东方例会','zh').address,undefined);
  assert.equal(getEventFacts('第三届东方南堂界遇','zh').startDate,'2024-12-08T14:00+08:00');
  assert.equal(getEventFacts('民俗幻想乡上海海关学院东方例会','en').venue,undefined);
  assert.deepEqual(getEventFacts(fixtureSlug,'en').memberIds,[]);
  console.log(JSON.stringify({realConcertH1Demotion:['zh','en','ja'],missingActivityTranslation:'Chinese original with language',partialBlueprint:'Chinese original with all sections',
    missingAndPartialNotices:'Chinese original, all original resource URLs retained',completeNotice:'translation and Chinese original retained',
    schoolAndGroupFallback:'independent',maskedGroup:'campus handbook without personal account',
    unquotedDate:'2026-12-01',plainLink:'clickable with original adjacent Chinese punctuation',eventFacts:'corroborated dates, venue and campus addresses, missing venue and participation anchors checked'},null,2));
}
run().catch(error=>{console.error(error);process.exitCode=1;}).finally(()=>{
  process.chdir(oldWorkingDirectory);
  fs.rmSync(fixture,{recursive:true,force:true});
});
