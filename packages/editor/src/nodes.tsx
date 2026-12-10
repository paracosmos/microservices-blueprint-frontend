'use client';

import { getLinkAttributes } from '@platejs/link';
import {
  NodeApi,
  type TCaptionProps,
  type TImageElement,
  type TLinkElement,
} from 'platejs';
import Image from 'next/image';
import {
  PlateElement,
  PlateLeaf,
  type PlateElementProps,
  type PlateLeafProps,
} from 'platejs/react';

const SAFE_LINK = /^(https?:|mailto:)/i;
export const SAFE_IMAGE = /^https?:/i;

export const ParagraphElement = (props: PlateElementProps) => (
  <PlateElement {...props} className="my-2 leading-7" />
);

export const H2Element = (props: PlateElementProps) => (
  <PlateElement
    {...props}
    as="h2"
    className="mt-6 mb-2 font-heading text-2xl font-semibold tracking-tight"
  />
);

export const H4Element = (props: PlateElementProps) => (
  <PlateElement
    {...props}
    as="h4"
    className="mt-4 mb-2 font-heading text-lg font-semibold"
  />
);

export const H3Element = (props: PlateElementProps) => (
  <PlateElement
    {...props}
    as="h3"
    className="mt-4 mb-2 font-heading text-xl font-semibold"
  />
);

export const BlockquoteElement = (props: PlateElementProps) => (
  <PlateElement
    {...props}
    as="blockquote"
    className="my-2 border-l-2 pl-4 text-muted-foreground italic"
  />
);

/** Only web and mail links get an href; anything else renders as text. */
export const LinkElement = (props: PlateElementProps<TLinkElement>) => {
  const attributes = getLinkAttributes(props.editor, props.element);
  const href =
    attributes.href && SAFE_LINK.test(attributes.href)
      ? attributes.href
      : undefined;
  return (
    <PlateElement
      {...props}
      as="a"
      className="font-medium text-primary underline underline-offset-4"
      attributes={{
        ...props.attributes,
        href,
        rel: 'noopener noreferrer nofollow',
        target: '_blank',
      }}
    />
  );
};

export const CodeLeaf = (props: PlateLeafProps) => (
  <PlateLeaf
    {...props}
    as="code"
    className="rounded bg-muted px-1 py-0.5 font-mono text-sm"
  />
);

/** Uploads arrive at an unknown size, so the image is not optimized. */
export const ImageElement = (
  props: PlateElementProps<TImageElement & TCaptionProps>,
) => {
  const { url, caption } = props.element;
  const alt = caption?.map((node) => NodeApi.string(node)).join('') ?? '';
  return (
    <PlateElement {...props} className="my-4">
      <div contentEditable={false}>
        {SAFE_IMAGE.test(url) ? (
          <Image
            src={url}
            alt={alt}
            width={0}
            height={0}
            sizes="100vw"
            unoptimized
            referrerPolicy="no-referrer"
            className="h-auto w-auto max-w-full rounded-md"
          />
        ) : null}
      </div>
      {props.children}
    </PlateElement>
  );
};
