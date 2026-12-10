'use client';

import {
  BlockquoteRules,
  BoldRules,
  CodeRules,
  HeadingRules,
  ItalicRules,
  StrikethroughRules,
} from '@platejs/basic-nodes';
import {
  BlockquotePlugin,
  BoldPlugin,
  CodePlugin,
  H1Plugin,
  H2Plugin,
  H3Plugin,
  H4Plugin,
  H5Plugin,
  H6Plugin,
  ItalicPlugin,
  StrikethroughPlugin,
} from '@platejs/basic-nodes/react';
import { IndentPlugin } from '@platejs/indent/react';
import { LinkPlugin } from '@platejs/link/react';
import { BulletedListRules, OrderedListRules } from '@platejs/list';
import { ListPlugin } from '@platejs/list/react';
import { MarkdownPlugin } from '@platejs/markdown';
import { ImagePlugin } from '@platejs/media/react';
import { KEYS } from 'platejs';
import { ParagraphPlugin } from 'platejs/react';
import remarkGfm from 'remark-gfm';

import {
  BlockquoteElement,
  CodeLeaf,
  H2Element,
  H3Element,
  H4Element,
  ImageElement,
  SAFE_IMAGE,
  LinkElement,
  ParagraphElement,
} from './nodes';

const LIST_TARGETS = [KEYS.p, KEYS.h2, KEYS.h3, KEYS.blockquote];

/** Every node and mark here has a Markdown form, so content round-trips through the stored string. */
export const editorKit = [
  ParagraphPlugin.withComponent(ParagraphElement),
  H2Plugin.configure({ inputRules: [HeadingRules.markdown()] }).withComponent(
    H2Element,
  ),
  H3Plugin.withComponent(H3Element),
  // Markdown written elsewhere may use any level; the toolbar offers only two.
  // A post sits under the page's h1, so a top-level heading renders as h2.
  H1Plugin.withComponent(H2Element),
  H4Plugin.withComponent(H4Element),
  H5Plugin.withComponent(H4Element),
  H6Plugin.withComponent(H4Element),
  BlockquotePlugin.configure({
    inputRules: [BlockquoteRules.markdown()],
  }).withComponent(BlockquoteElement),
  BoldPlugin.configure({ inputRules: [BoldRules.markdown({ variant: '*' })] }),
  ItalicPlugin.configure({
    inputRules: [ItalicRules.markdown({ variant: '_' })],
  }),
  StrikethroughPlugin.configure({
    inputRules: [StrikethroughRules.markdown()],
  }),
  CodePlugin.configure({ inputRules: [CodeRules.markdown()] }).withComponent(
    CodeLeaf,
  ),
  LinkPlugin.withComponent(LinkElement),
  // Uploads go through the presigned flow, never as pasted data URLs.
  ImagePlugin.configure({
    options: { disableEmbedInsert: true, disableUploadInsert: true },
  })
    // Pasted HTML can carry data: images; drop them before they reach the Markdown.
    .overrideEditor(({ editor, tf: { normalizeNode } }) => ({
      transforms: {
        normalizeNode(entry, options) {
          const [node, path] = entry;
          if (
            node.type === KEYS.img &&
            typeof node.url === 'string' &&
            !SAFE_IMAGE.test(node.url)
          ) {
            editor.tf.removeNodes({ at: path });
            return;
          }
          normalizeNode(entry, options);
        },
      },
    }))
    .withComponent(ImageElement),
  IndentPlugin.configure({ inject: { targetPlugins: LIST_TARGETS } }),
  ListPlugin.configure({
    inject: { targetPlugins: LIST_TARGETS },
    inputRules: [BulletedListRules.markdown(), OrderedListRules.markdown()],
  }),
  MarkdownPlugin.configure({ options: { remarkPlugins: [remarkGfm] } }),
];
