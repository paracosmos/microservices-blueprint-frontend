import { PostList } from '@blueprint/app/post-list';

import { verifyAdmin } from '@/lib/dal';

export default async function PostsPage() {
  await verifyAdmin();
  return (
    <>
      <h1 className="font-heading text-2xl font-semibold tracking-tight">
        Posts
      </h1>
      <p className="text-muted-foreground">
        Every post on the board. Moderation arrives with the backend admin API;
        today only an author can delete a post.
      </p>
      <PostList />
    </>
  );
}
