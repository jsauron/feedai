/** Bloc hashtags prêt à coller sous la légende Instagram. */
export function formatHashtagBlock(tags: string[]): string {
  const clean = tags
    .map((t) => t.trim().replace(/^#+/, '').toLowerCase())
    .filter((t) => t.length >= 3);
  if (!clean.length) return '';
  return clean.map((t) => `#${t}`).join(' ');
}

export function joinCaptionAndHashtags(caption: string, tags: string[]): string {
  const block = formatHashtagBlock(tags);
  if (!block) return caption.trim();
  return `${caption.trim()}\n\n${block}`;
}
