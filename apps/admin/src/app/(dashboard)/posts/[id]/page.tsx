import { PostView } from '@/components/posts/post-view';
import { verifyAdmin } from '@/lib/dal';

export default async function PostPage({
  params,
}: Readonly<{ params: Promise<{ id: string }> }>) {
  await verifyAdmin();
  const { id } = await params;
  return <PostView id={id} />;
}
