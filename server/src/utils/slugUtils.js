export function toSlug(input, fallback = 'planner') {
  const cleaned = String(input || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  return cleaned || fallback;
}

export function toFieldKey(input, fallback = 'field') {
  const cleaned = String(input || '')
    .toLowerCase()
    .trim()
    .replace(/\(.*?\)/g, ' ')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 64);
  if (cleaned) return cleaned;
  const full = String(input || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 64);
  return full || fallback;
}

export function ensureUniqueKey(baseKey, existingSet, separator = '_') {
  if (!existingSet.has(baseKey)) return baseKey;
  let suffix = 2;
  while (existingSet.has(`${baseKey}${separator}${suffix}`)) {
    suffix += 1;
  }
  return `${baseKey}${separator}${suffix}`;
}
