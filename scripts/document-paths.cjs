const { readdirSync, readFileSync } = require('node:fs');
const path = require('node:path');
const matter = require('gray-matter');

// Pages, original slugs and directory IDs are the authority for public document routes.
// The edge can then return a complete localized 404 before React begins streaming.
module.exports = function documentPaths() {
  const result = [];
  function walk(directory, base) {
    const entries = readdirSync(directory, { withFileTypes: true });
    if (entries.some((entry) => entry.name === 'page.tsx')) result.push(base || '/');
    for (const entry of entries) {
      if (entry.isDirectory() && !entry.name.startsWith('[')) {
        walk(path.join(directory, entry.name), base + '/' + entry.name);
      }
    }
  }
  walk('src/app/[locale]', '');
  for (const [directory, section] of [
    ['activities', 'activities'],
    ['blueprints', 'activities-library'],
  ]) {
    const root = path.join('content', directory);
    for (const entry of readdirSync(root).filter((file) => file.endsWith('.md'))) {
      const { data } = matter(readFileSync(path.join(root, entry), 'utf8'));
      result.push('/' + section + '/' + (data.slug || path.basename(entry, '.md')));
    }
  }
  const schools = JSON.parse(readFileSync('content/schools/directory.json', 'utf8'));
  const paths = [...result, ...schools.map((school) => '/schools/' + school.id)];
  if (new Set(paths).size !== paths.length) throw new Error('Duplicate SCTA document paths');
  const isUnlisted = (pathname) => pathname === '/badges' || pathname.startsWith('/badges/');
  return {
    indexable: paths.filter((pathname) => !isUnlisted(pathname)),
    unlisted: paths.filter(isUnlisted),
  };
};
