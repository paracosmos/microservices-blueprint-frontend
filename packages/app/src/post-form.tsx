'use client';

import { useValidationErrors } from '@blueprint/i18n/use-validation-errors';
import { newPostSchema, type NewPost } from '@blueprint/schema';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { createSubmissionKey } from '@blueprint/auth/client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';

import { PostEditor } from '@blueprint/editor/post-editor';

import { Button, buttonVariants } from '@blueprint/ui/components/button';
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldTitle,
} from '@blueprint/ui/components/field';
import { Input } from '@blueprint/ui/components/input';
import { useInFlight } from '@blueprint/ui/hooks/use-in-flight';

import { boardKeys, createPost, postHref, uploadImage } from './board-api';

const EMPTY: NewPost = { title: '', content: '' };

interface PostFieldsProps {
  /** What the fields start from; later changes to it are ignored. */
  initial: NewPost;
  submitLabel: string;
  /** Sends the post; the form stays busy after it succeeds. */
  save: (values: NewPost) => Promise<unknown>;
  failure: (error: Error) => string;
  cancelHref?: string;
}

const PostFields = ({
  initial,
  submitLabel,
  save,
  failure,
  cancelHref,
}: PostFieldsProps) => {
  const t = useTranslations('postForm');
  const toErrors = useValidationErrors();
  const form = useForm<NewPost>({
    resolver: zodResolver(newPostSchema),
    defaultValues: initial,
  });
  const { errors } = form.formState;
  const lock = useInFlight();
  const submit = useMutation({ mutationFn: save });
  // Stays busy after success until the post opens.
  const isBusy = lock.pending || submit.isSuccess;

  return (
    <form
      noValidate
      onSubmit={lock.guard(
        form.handleSubmit((values) => submit.mutateAsync(values)),
      )}
    >
      <FieldGroup>
        <Field data-invalid={!!errors.title}>
          <FieldLabel htmlFor="title">{t('title')}</FieldLabel>
          <Input
            id="title"
            aria-invalid={!!errors.title}
            aria-describedby="title-error"
            {...form.register('title')}
          />
          <FieldError id="title-error" errors={toErrors(errors.title)} />
        </Field>
        <Field data-invalid={!!errors.content}>
          <FieldTitle id="content-label">{t('content')}</FieldTitle>
          <Controller
            control={form.control}
            name="content"
            render={({ field }) => (
              <PostEditor
                defaultValue={field.value}
                onChange={field.onChange}
                onBlur={field.onBlur}
                labelledBy="content-label"
                describedBy="content-error"
                isInvalid={!!errors.content}
                uploadImage={uploadImage}
              />
            )}
          />
          <FieldError id="content-error" errors={toErrors(errors.content)} />
        </Field>
        {submit.isError ? (
          <FieldError>{failure(submit.error)}</FieldError>
        ) : null}
        <Field>
          <Button type="submit" loading={isBusy}>
            {submitLabel}
          </Button>
          {cancelHref && !isBusy ? (
            <Link
              href={cancelHref}
              className={buttonVariants({ variant: 'outline' })}
            >
              {t('cancel')}
            </Link>
          ) : null}
        </Field>
      </FieldGroup>
    </form>
  );
};

/** Writes a post, then opens it. */
export const PostForm = ({ basePath }: { basePath: string }) => {
  const t = useTranslations('postForm');
  const router = useRouter();
  const queryClient = useQueryClient();
  const [submission] = useState(createSubmissionKey);

  return (
    <PostFields
      initial={EMPTY}
      submitLabel={t('submit')}
      save={async (values) => {
        const post = await createPost(values, submission.keyFor(values));
        submission.reset();
        await queryClient.invalidateQueries({ queryKey: boardKeys.lists() });
        router.push(postHref(basePath, post.id));
      }}
      failure={() => t('failed')}
    />
  );
};

interface EditPostFormProps {
  /** The post just read, not a cached copy that could undo a newer edit. */
  post: NewPost;
  /** Saves the edit and refreshes what shows the post. */
  save: (values: NewPost) => Promise<unknown>;
  failure: (error: Error) => string;
  /** The post's page, opened after saving or cancelling. */
  postHref: string;
}

/** Edits a post, then opens it again. */
export const EditPostForm = ({
  post: { title, content },
  save,
  failure,
  postHref: href,
}: EditPostFormProps) => {
  const t = useTranslations('postForm');
  const router = useRouter();

  return (
    <PostFields
      initial={{ title, content }}
      submitLabel={t('save')}
      save={async (values) => {
        await save(values);
        router.push(href);
      }}
      failure={failure}
      cancelHref={href}
    />
  );
};
