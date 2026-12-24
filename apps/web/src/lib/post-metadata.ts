import { postHref } from '@blueprint/app/board-api';
import { publicOrigin, readAsVisitor } from '@blueprint/auth/next';
import { postSchema, type Post } from '@blueprint/schema';
import type { Metadata } from 'next';

import { excerpt } from './excerpt';
import { POSTS_PATH } from './routes';

/** Link preview bots wait for the metadata, so it gives up early. */
const TIMEOUT_MS = 3000;

/** The post as a visitor sees it; undefined when it is hidden, deleted or unknown. */
const readPost = async (id: string): Promise<Post | undefined> => {
  const response = await readAsVisitor(['api', 'v1', 'posts', id], TIMEOUT_MS);
  if (response.status === 404) {
    return undefined;
  }
  if (!response.ok) {
    throw new Error(`GET /api/v1/posts/{id} returned ${response.status}`);
  }
  return postSchema.parse(await response.json());
};

const describePost = (post: Post): Metadata => {
  const { title } = post;
  const description = excerpt(post.content) || undefined;
  const origin = publicOrigin();
  const url = origin && new URL(postHref(POSTS_PATH, post.id), origin).href;
  return {
    title: `${title} | Blueprint`,
    ...(description ? { description } : {}),
    ...(url ? { alternates: { canonical: url } } : {}),
    openGraph: {
      type: 'article',
      siteName: 'Blueprint',
      title,
      description,
      url,
      publishedTime: new Date(post.createdAt).toISOString(),
    },
    twitter: { card: 'summary', title, description },
  };
};

/** Title and link preview of a post page; the site's defaults when the post cannot be read. */
export const postMetadata = async (id: string): Promise<Metadata> => {
  try {
    const post = await readPost(id);
    return post ? describePost(post) : {};
  } catch (error) {
    console.error('reading a post for its metadata failed', error);
    return {};
  }
};
