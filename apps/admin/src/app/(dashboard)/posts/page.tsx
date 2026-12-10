import Link from 'next/link';

import { PostList } from '@blueprint/app/post-list';
import { buttonVariants } from '@blueprint/ui/components/button';

import { verifyAdmin } from '@/lib/dal';
import { NEW_POST_PATH, POSTS_PATH } from '@/lib/routes';

export default async function PostsPage() {
  await verifyAdmin();
  return (
    <>
      <div className="flex items-center justify-between gap-4">
        <h1 className="font-heading text-2xl font-semibold tracking-tight">
          Posts
        </h1>
        <Link href={NEW_POST_PATH} className={buttonVariants()}>
          New post
        </Link>
      </div>
      <p className="text-muted-foreground">
        Every post on the board. Moderation arrives with the backend admin API;
        today only an author can delete a post.
      </p>
      <PostList basePath={POSTS_PATH} />
    </>
  );
}
