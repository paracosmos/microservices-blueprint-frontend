'use client';

import { newPostSchema, type NewPost } from '@blueprint/schema';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';

import { Button } from '@blueprint/ui/components/button';
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from '@blueprint/ui/components/field';
import { Input } from '@blueprint/ui/components/input';
import { Textarea } from '@blueprint/ui/components/textarea';

import { boardKeys, createPost, postHref } from '@blueprint/app/board-api';

/** Writes a post, then opens it. */
export const PostForm = ({ basePath }: { basePath: string }) => {
  const router = useRouter();
  const queryClient = useQueryClient();
  const form = useForm<NewPost>({
    resolver: zodResolver(newPostSchema),
    defaultValues: { title: '', content: '' },
  });
  const { errors } = form.formState;
  const create = useMutation({
    mutationFn: createPost,
    onSuccess: async (post) => {
      await queryClient.invalidateQueries({ queryKey: boardKeys.lists() });
      router.push(postHref(basePath, post.id));
    },
  });

  return (
    <form
      noValidate
      onSubmit={form.handleSubmit((values) => create.mutate(values))}
    >
      <FieldGroup>
        <Field data-invalid={!!errors.title}>
          <FieldLabel htmlFor="title">Title</FieldLabel>
          <Input
            id="title"
            aria-invalid={!!errors.title}
            aria-describedby="title-error"
            {...form.register('title')}
          />
          <FieldError id="title-error" errors={[errors.title]} />
        </Field>
        <Field data-invalid={!!errors.content}>
          <FieldLabel htmlFor="content">Content</FieldLabel>
          <Textarea
            id="content"
            rows={8}
            aria-invalid={!!errors.content}
            aria-describedby="content-error"
            {...form.register('content')}
          />
          <FieldError id="content-error" errors={[errors.content]} />
        </Field>
        {create.isError ? (
          <FieldError>Could not publish the post. Try again.</FieldError>
        ) : null}
        <Field>
          <Button type="submit" disabled={create.isPending}>
            {create.isPending ? 'Publishing...' : 'Publish'}
          </Button>
        </Field>
      </FieldGroup>
    </form>
  );
};
