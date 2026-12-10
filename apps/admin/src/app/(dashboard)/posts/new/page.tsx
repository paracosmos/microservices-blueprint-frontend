import { PostForm } from '@blueprint/app/post-form';

import { POSTS_PATH } from '@/lib/routes';
import { verifyAdmin } from '@/lib/dal';

export default async function NewPostPage() {
  await verifyAdmin();
  return (
    <>
      <h1 className="font-heading text-2xl font-semibold tracking-tight">
        New post
      </h1>
      <PostForm basePath={POSTS_PATH} />
    </>
  );
}
