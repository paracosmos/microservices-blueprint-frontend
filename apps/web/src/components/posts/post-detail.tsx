'use client';

import { createSubmissionKey } from '@blueprint/auth/client';
import {
  newCommentSchema,
  type NewComment,
  type Post,
} from '@blueprint/schema';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type UseQueryResult,
} from '@tanstack/react-query';
import { HeartIcon } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useRef, useState, type RefObject } from 'react';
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
import { useInFlight } from '@blueprint/ui/hooks/use-in-flight';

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
  isNotFound,
  isRateLimited,
  isUnavailable,
  retryList,
} from '@blueprint/app/api-error';
import {
  addComment,
  authorLabel,
  boardKeys,
  deleteComment,
  deletePost,
  fetchComments,
  fetchLiked,
  fetchPost,
  formatCount,
  formatDate,
  PAGE_SIZE,
  setLiked,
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
    queryFn: () => fetchPost(id, viewerId !== null),
  });
  const liked = useQuery({
    queryKey: boardKeys.liked(id),
    queryFn: () => fetchLiked(id),
    enabled: viewerId !== null,
    retry: retryList,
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
          ? '존재하지 않는 게시글입니다.'
          : '게시글을 불러오지 못했습니다.'}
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
      <LikeButton
        id={id}
        count={post.data.likeCount}
        viewerId={viewerId}
        signInHref={signInHref}
        liked={liked}
      />
      {viewerId === post.data.authorId ? (
        <div className="flex flex-col gap-2">
          <AlertDialog open={isConfirming} onOpenChange={setIsConfirming}>
            <AlertDialogTrigger
              render={
                <Button
                  variant="destructive"
                  loading={remove.isPending || remove.isSuccess}
                />
              }
            >
              게시글 삭제
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>이 게시글을 삭제할까요?</AlertDialogTitle>
                <AlertDialogDescription>
                  게시판에서 더 이상 보이지 않습니다.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>취소</AlertDialogCancel>
                <AlertDialogAction
                  variant="destructive"
                  onClick={() => remove.mutateAsync()}
                >
                  삭제
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
          {remove.isError ? (
            <p role="alert" className="text-sm text-destructive">
              게시글을 삭제하지 못했습니다.
            </p>
          ) : null}
        </div>
      ) : null}
      <Separator />
      <Comments id={id} viewerId={viewerId} signInHref={signInHref} />
    </article>
  );
};

interface LikeButtonProps extends Pick<
  PostDetailProps,
  'id' | 'viewerId' | 'signInHref'
> {
  count: number;
  /** Whether the member liked the post; started next to the post read. */
  liked: UseQueryResult<boolean>;
}

const likeFailure = (error: Error) => {
  if (isRateLimited(error)) {
    return '요청이 많습니다. 잠시 뒤 다시 시도해 주세요.';
  }
  if (isUnavailable(error)) {
    return '지금은 좋아요를 반영할 수 없습니다. 잠시 뒤 다시 시도해 주세요.';
  }
  return '좋아요를 반영하지 못했습니다.';
};

/** The like count; a member toggles their like at once and gets it back if the call fails. */
const LikeButton = ({
  id,
  count,
  viewerId,
  signInHref,
  liked,
}: LikeButtonProps) => {
  const queryClient = useQueryClient();
  const toggle = useMutation({
    mutationFn: (next: boolean) => setLiked(id, next),
    onMutate: async (next) => {
      await queryClient.cancelQueries({ queryKey: boardKeys.liked(id) });
      await queryClient.cancelQueries({
        queryKey: boardKeys.post(id),
        exact: true,
      });
      const before = queryClient.getQueryData<Post>(boardKeys.post(id));
      queryClient.setQueryData(boardKeys.liked(id), next);
      queryClient.setQueryData<Post>(
        boardKeys.post(id),
        (current) =>
          current && {
            ...current,
            likeCount: Math.max(0, current.likeCount + (next ? 1 : -1)),
          },
      );
      return { before };
    },
    onError: (_error, next, context) => {
      queryClient.setQueryData(boardKeys.liked(id), !next);
      queryClient.setQueryData(boardKeys.post(id), context?.before);
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: boardKeys.lists() }),
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({
          queryKey: boardKeys.post(id),
          exact: true,
        }),
        queryClient.invalidateQueries({ queryKey: boardKeys.liked(id) }),
      ]),
  });
  const lock = useInFlight();
  const label = `좋아요 ${formatCount(count)}`;

  if (viewerId === null) {
    return (
      <Link
        href={signInHref}
        className={buttonVariants({ variant: 'outline', className: 'w-fit' })}
        aria-label={`${label}, 로그인하고 좋아요 누르기`}
      >
        <HeartIcon data-icon="inline-start" aria-hidden />
        {label}
      </Link>
    );
  }
  const isLiked = liked.data === true;
  return (
    <div className="flex flex-col gap-2">
      <Button
        variant={isLiked ? 'default' : 'outline'}
        className="w-fit"
        aria-pressed={isLiked}
        disabled={liked.isPending}
        // Locked without a spinner: the count already shows the change.
        aria-disabled={lock.pending}
        onClick={lock.guard(() => toggle.mutateAsync(!isLiked))}
      >
        <HeartIcon
          data-icon="inline-start"
          aria-hidden
          className={isLiked ? 'fill-current' : ''}
        />
        {label}
      </Button>
      {toggle.isError ? (
        <p role="alert" className="text-sm text-destructive">
          {likeFailure(toggle.error)}
        </p>
      ) : null}
    </div>
  );
};

const Comments = ({
  id,
  viewerId,
  signInHref,
}: Pick<PostDetailProps, 'id' | 'viewerId' | 'signInHref'>) => {
  const comments = useInfiniteQuery({
    queryKey: boardKeys.comments(id),
    queryFn: ({ pageParam }) => fetchComments(id, pageParam, viewerId !== null),
    initialPageParam: 0,
    getNextPageParam: (last) =>
      (last.page + 1) * PAGE_SIZE < last.totalElements
        ? last.page + 1
        : undefined,
  });
  const heading = useRef<HTMLHeadingElement>(null);
  const items = comments.data?.pages.flatMap((page) => page.items) ?? [];

  return (
    <section className="flex flex-col gap-4">
      <h2
        ref={heading}
        tabIndex={-1}
        className="font-heading text-xl font-semibold outline-none"
      >
        댓글
      </h2>
      {comments.isError ? (
        <p role="alert" className="text-sm text-destructive">
          댓글을 불러오지 못했습니다.
        </p>
      ) : null}
      {comments.isSuccess && items.length === 0 ? (
        <p className="text-muted-foreground">아직 댓글이 없습니다.</p>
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
            {viewerId === comment.authorId ? (
              <DeleteComment
                postId={id}
                id={comment.id}
                body={comment.body}
                heading={heading}
              />
            ) : null}
          </li>
        ))}
      </ul>
      {comments.hasNextPage ? (
        <Button variant="outline" onClick={() => comments.fetchNextPage()}>
          댓글 더 보기
        </Button>
      ) : null}
      {viewerId ? (
        <CommentForm id={id} />
      ) : (
        <Link
          href={signInHref}
          className={buttonVariants({ variant: 'outline' })}
        >
          로그인하고 댓글 쓰기
        </Link>
      )}
    </section>
  );
};

/** Enough of a comment to tell its button apart. */
const LABEL_LENGTH = 30;

interface DeleteCommentProps {
  postId: string;
  id: string;
  body: string;
  /** Takes the focus once the comment and its button are gone. */
  heading: RefObject<HTMLHeadingElement | null>;
}

const DeleteComment = ({ postId, id, body, heading }: DeleteCommentProps) => {
  const queryClient = useQueryClient();
  const [isConfirming, setIsConfirming] = useState(false);
  const remove = useMutation({
    mutationFn: () => deleteComment(postId, id),
    onSuccess: async () => {
      setIsConfirming(false);
      await queryClient.invalidateQueries({
        queryKey: boardKeys.comments(postId),
      });
      heading.current?.focus();
    },
    onError: () => setIsConfirming(false),
  });

  return (
    <div className="flex flex-col items-start gap-2">
      <AlertDialog open={isConfirming} onOpenChange={setIsConfirming}>
        <AlertDialogTrigger
          aria-label={`댓글 삭제: ${body.slice(0, LABEL_LENGTH)}`}
          render={
            <Button
              variant="destructive"
              size="sm"
              loading={remove.isPending}
            />
          }
        >
          삭제
        </AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>이 댓글을 삭제할까요?</AlertDialogTitle>
            <AlertDialogDescription>되돌릴 수 없습니다.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>취소</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => remove.mutateAsync()}
            >
              삭제
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      {remove.isError ? (
        <p role="alert" className="text-sm text-destructive">
          댓글을 삭제하지 못했습니다. 다시 시도해 주세요.
        </p>
      ) : null}
    </div>
  );
};

const CommentForm = ({ id }: { id: string }) => {
  const queryClient = useQueryClient();
  const form = useForm<NewComment>({
    resolver: zodResolver(newCommentSchema),
    defaultValues: { body: '' },
  });
  const { errors } = form.formState;
  const lock = useInFlight();
  const [submission] = useState(createSubmissionKey);
  const add = useMutation({
    mutationFn: (values: NewComment) =>
      addComment(id, values, submission.keyFor({ id, ...values })),
    onSuccess: async () => {
      submission.reset();
      form.reset();
      await queryClient.invalidateQueries({
        queryKey: boardKeys.comments(id),
      });
    },
  });

  return (
    <form
      noValidate
      onSubmit={lock.guard(
        form.handleSubmit((values) => add.mutateAsync(values)),
      )}
    >
      <FieldGroup>
        <Field data-invalid={!!errors.body}>
          <FieldLabel htmlFor="comment">댓글 쓰기</FieldLabel>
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
          <FieldError>
            댓글을 등록하지 못했습니다. 다시 시도해 주세요.
          </FieldError>
        ) : null}
        <Field>
          <Button type="submit" loading={lock.pending}>
            등록
          </Button>
        </Field>
      </FieldGroup>
    </form>
  );
};
