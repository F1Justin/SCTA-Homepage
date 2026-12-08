// The layout generator and Next loaders resolve source fields in the same way.
export function activitySourceDate(document, verifiedStart) {
  if (verifiedStart) return verifiedStart;
  const value = document.data.date;
  if (!(value instanceof Date)) return String(value ?? '');
  // YAML casts an unquoted date to UTC. Keep the precision written by the editor.
  return document.matter.match(/^date:[ \t]*(\d[^#\r\n]*)/m)?.[1].trim() || value.toISOString();
}

export function parseShanghaiDate(value) {
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return new Date(value + 'T00:00:00+08:00');
  if (/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?$/.test(value)) {
    return new Date(value.replace(' ', 'T') + '+08:00');
  }
  return new Date(value);
}

export function isMingzhuyan(seriesId, title) {
  return seriesId === 'mingzhuyan' || /明珠宴/.test(title);
}

export function posterProminence(value, seriesId, title) {
  if (value === 'featured' || value === 'normal') return value;
  return isMingzhuyan(seriesId, title) ? 'featured' : 'normal';
}
