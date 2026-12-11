'use client';

import { newCommentSchema, type NewComment } from '@blueprint/schema';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useForm } from 'react-hook-form';

import { PostContent } from '@blueprint/editor/post-content';

import { Button, buttonVariants } from '@blueprint/ui/components/button';
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from '@blueprint/ui/components/field';
import { Separator } from '@blueprint/ui/components/separator';
import { Skeleton } from '@blueprint/ui/components/skeleton';
import { Textarea } from '@blueprint/ui/components/textarea';

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@blueprint/ui/components/alert-dialog';

import {
  addComment,
  authorLabel,
  boardKeys,
  deletePost,
  fetchComments,
  fetchPost,
  formatDate,
  isNotFound,
  PAGE_SIZE,
} from '@blueprint/app/board-api';

interface PostDetailProps {
  id: string;
  /** Member id of the signed-in reader, or null for a visitor. */
  viewerId: string | null;
  /** Where a visitor goes to sign in and come back. */
  signInHref: string;
  /** Where to go after the post is deleted. */
  listHref: string;
}

/** A post with its comments; members comment, the author deletes. */
export const PostDetail = ({
  id,
  viewerId,
  signInHref,
  listHref,
}: PostDetailProps) => {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [isConfirming, setIsConfirming] = useState(false);
  const post = useQuery({
    queryKey: boardKeys.post(id),
    queryFn: () => fetchPost(id),
  });
  const remove = useMutation({
    mutationFn: () => deletePost(id),
    onSuccess: async () => {
      queryClient.removeQueries({ queryKey: boardKeys.post(id) });
      await queryClient.invalidateQueries({ queryKey: boardKeys.lists() });
      router.push(listHref);
    },
    onSettled: () => setIsConfirming(false),
  });

  if (post.isPending) {
    return <Skeleton className="h-40 w-full" />;
  }
  if (post.isError) {
    return (
      <p role="alert" className="text-sm text-destructive">
        {isNotFound(post.error)
          ? 'This post does not exist.'
          : 'Could not load the post.'}
      </p>
    );
  }

  return (
    <article className="flex flex-col gap-6">
      <header className="flex flex-col gap-2">
        <h1 className="font-heading text-3xl font-semibold tracking-tight">
          {post.data.title}
        </h1>
        <p className="text-sm text-muted-foreground">
          {authorLabel(post.data.authorId, post.data.authorNickname)} ·{' '}
          {formatDate(post.data.createdAt)}
        </p>
      </header>
      <PostContent markdown={post.data.content} />
      {viewerId === post.data.authorId ? (
        <div className="flex flex-col gap-2">
          <AlertDialog open={isConfirming} onOpenChange={setIsConfirming}>
            <AlertDialogTrigger
              render={
                <Button variant="destructive" disabled={remove.isPending} />
              }
            >
              Delete post
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Delete this post?</AlertDialogTitle>
                <AlertDialogDescription>
                  It will no longer appear on the board.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction
                  variant="destructive"
                  disabled={remove.isPending}
                  onClick={() => remove.mutate()}
                >
                  Delete
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
          {remove.isError ? (
            <p role="alert" className="text-sm text-destructive">
              Could not delete the post.
            </p>
          ) : null}
        </div>
      ) : null}
      <Separator />
      <Comments id={id} viewerId={viewerId} signInHref={signInHref} />
    </article>
  );
};

const Comments = ({
  id,
  viewerId,
  signInHref,
}: Pick<PostDetailProps, 'id' | 'viewerId' | 'signInHref'>) => {
  const comments = useInfiniteQuery({
    queryKey: boardKeys.comments(id),
    queryFn: ({ pageParam }) => fetchComments(id, pageParam),
    initialPageParam: 0,
    getNextPageParam: (last) =>
      (last.page + 1) * PAGE_SIZE < last.totalElements
        ? last.page + 1
        : undefined,
  });
  const items = comments.data?.pages.flatMap((page) => page.items) ?? [];

  return (
    <section className="flex flex-col gap-4">
      <h2 className="font-heading text-xl font-semibold">Comments</h2>
      {comments.isError ? (
        <p role="alert" className="text-sm text-destructive">
          Could not load the comments.
        </p>
      ) : null}
      {comments.isSuccess && items.length === 0 ? (
        <p className="text-muted-foreground">No comments yet.</p>
      ) : null}
      <ul className="flex flex-col gap-3" data-testid="comments">
        {items.map((comment) => (
          <li
            key={comment.id}
            className="flex flex-col gap-1 rounded-lg border px-4 py-3"
          >
            <p className="whitespace-pre-wrap">{comment.body}</p>
            <p className="text-xs text-muted-foreground">
              {authorLabel(comment.authorId, comment.authorNickname)} ·{' '}
              {formatDate(comment.createdAt)}
            </p>
          </li>
        ))}
      </ul>
      {comments.hasNextPage ? (
        <Button
          variant="outline"
          disabled={comments.isFetchingNextPage}
          onClick={() => comments.fetchNextPage()}
        >
          More comments
        </Button>
      ) : null}
      {viewerId ? (
        <CommentForm id={id} />
      ) : (
        <Link
          href={signInHref}
          className={buttonVariants({ variant: 'outline' })}
        >
          Sign in to comment
        </Link>
      )}
    </section>
  );
};

const CommentForm = ({ id }: { id: string }) => {
  const queryClient = useQueryClient();
  const form = useForm<NewComment>({
    resolver: zodResolver(newCommentSchema),
    defaultValues: { body: '' },
  });
  const { errors } = form.formState;
  const add = useMutation({
    mutationFn: (values: NewComment) => addComment(id, values),
    onSuccess: async () => {
      form.reset();
      await queryClient.invalidateQueries({
        queryKey: boardKeys.comments(id),
      });
    },
  });

  return (
    <form
      noValidate
      onSubmit={form.handleSubmit((values) => add.mutate(values))}
    >
      <FieldGroup>
        <Field data-invalid={!!errors.body}>
          <FieldLabel htmlFor="comment">Add a comment</FieldLabel>
          <Textarea
            id="comment"
            rows={3}
            aria-invalid={!!errors.body}
            aria-describedby="comment-error"
            {...form.register('body')}
          />
          <FieldError id="comment-error" errors={[errors.body]} />
        </Field>
        {add.isError ? (
          <FieldError>Could not post the comment. Try again.</FieldError>
        ) : null}
        <Field>
          <Button type="submit" disabled={add.isPending}>
            Comment
          </Button>
        </Field>
      </FieldGroup>
    </form>
  );
};
