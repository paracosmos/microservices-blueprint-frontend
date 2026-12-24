import type { Nodes } from 'mdast';
import { fromMarkdown } from 'mdast-util-from-markdown';
import { gfmFromMarkdown } from 'mdast-util-gfm';
import { gfm } from 'micromark-extension-gfm';

const MAX_CHARACTERS = 160;
/** Parsing slows with the square of some inputs, so only the start of a text is read. */
const MAX_SOURCE = 2000;
const LINE_BREAK_TAG = /^br\b/i;

/** Nodes whose children are blocks, so their texts are kept apart. */
const BLOCK_PARENTS = new Set<Nodes['type']>([
  'root',
  'blockquote',
  'list',
  'listItem',
  'table',
  'tableRow',
  'footnoteDefinition',
]);

/** The text between tags; the result never holds a `<`. */
const withoutTags = (html: string): string => {
  const [start = '', ...rest] = html.split('<');
  return rest.reduce(
    (text, part) =>
      text +
      (LINE_BREAK_TAG.test(part) ? ' ' : '') +
      part.slice(part.indexOf('>') + 1),
    start,
  );
};

const textOf = (node: Nodes): string => {
  if ('children' in node) {
    return node.children
      .map(textOf)
      .join(BLOCK_PARENTS.has(node.type) ? ' ' : '');
  }
  switch (node.type) {
    case 'text':
    case 'inlineCode':
    case 'code':
      return node.value;
    case 'break':
      return ' ';
    case 'html':
      return withoutTags(node.value);
    default:
      return '';
  }
};

/** The start of a Markdown text as one plain line; empty when it holds no words. */
export const excerpt = (markdown: string): string => {
  const tree = fromMarkdown(markdown.slice(0, MAX_SOURCE), {
    extensions: [gfm()],
    mdastExtensions: [gfmFromMarkdown()],
  });
  const characters = Array.from(textOf(tree).replaceAll(/\s+/g, ' ').trim());
  return characters.length > MAX_CHARACTERS
    ? `${characters
        .slice(0, MAX_CHARACTERS - 1)
        .join('')
        .trimEnd()}…`
    : characters.join('');
};
