/** Plate writes an empty paragraph as a zero-width space, which trim() keeps. */
const ZERO_WIDTH_SPACE = /\u200B/g;

/** The Markdown to store, or '' when the editor holds no visible text. */
export const toStoredMarkdown = (markdown: string) =>
  markdown.replaceAll(ZERO_WIDTH_SPACE, '').trim();
