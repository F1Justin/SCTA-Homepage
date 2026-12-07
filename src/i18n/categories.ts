const sourceCategories = {
  '例会': 'meetup',
  'LIVE': 'live',
  'THO': 'tho',
  '社团活动': 'club',
  '表演传递类': 'relay',
} as const;

export type CategoryId = (typeof sourceCategories)[keyof typeof sourceCategories];

export function categoryId(source: string): CategoryId {
  if (!Object.hasOwn(sourceCategories, source)) throw new Error('Unknown content category: ' + source);
  return sourceCategories[source as keyof typeof sourceCategories];
}
