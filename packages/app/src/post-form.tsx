'use client';

import { newPostSchema, type NewPost } from '@blueprint/schema';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { createSubmissionKey } from '@blueprint/auth/client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';

import { PostEditor } from '@blueprint/editor/post-editor';

import { Button } from '@blueprint/ui/components/button';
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

/** Writes a post, then opens it. */
export const PostForm = ({ basePath }: { basePath: string }) => {
  const router = useRouter();
  const queryClient = useQueryClient();
  const form = useForm<NewPost>({
    resolver: zodResolver(newPostSchema),
    defaultValues: { title: '', content: '' },
  });
  const { errors } = form.formState;
  const lock = useInFlight();
  const [submission] = useState(createSubmissionKey);
  const create = useMutation({
    mutationFn: (values: NewPost) =>
      createPost(values, submission.keyFor(values)),
    onSuccess: async (post) => {
      submission.reset();
      await queryClient.invalidateQueries({ queryKey: boardKeys.lists() });
      router.push(postHref(basePath, post.id));
    },
  });

  return (
    <form
      noValidate
      onSubmit={lock.guard(
        form.handleSubmit((values) => create.mutateAsync(values)),
      )}
    >
      <FieldGroup>
        <Field data-invalid={!!errors.title}>
          <FieldLabel htmlFor="title">제목</FieldLabel>
          <Input
            id="title"
            aria-invalid={!!errors.title}
            aria-describedby="title-error"
            {...form.register('title')}
          />
          <FieldError id="title-error" errors={[errors.title]} />
        </Field>
        <Field data-invalid={!!errors.content}>
          <FieldTitle id="content-label">내용</FieldTitle>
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
          <FieldError id="content-error" errors={[errors.content]} />
        </Field>
        {create.isError ? (
          <FieldError>
            게시글을 등록하지 못했습니다. 다시 시도해 주세요.
          </FieldError>
        ) : null}
        <Field>
          {/* Stays busy after success until the post opens. */}
          <Button type="submit" loading={lock.pending || create.isSuccess}>
            등록
          </Button>
        </Field>
      </FieldGroup>
    </form>
  );
};
