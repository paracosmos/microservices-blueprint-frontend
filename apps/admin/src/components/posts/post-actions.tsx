import type { AdminPostSummary } from '@blueprint/schema';
import { useTranslations } from 'next-intl';

import { ActionButton, ReasonButton } from '@/components/reason-dialog';
import { removeContent, setPostHidden } from '@/lib/admin-api';

import { postStatus } from './post-status';

/** Hiding, showing again and deleting; a deleted post has no way back. */
export const PostActions = ({ post }: { post: AdminPostSummary }) => {
  const t = useTranslations();
  const status = postStatus(post);
  if (status === 'deleted') {
    return null;
  }
  const { id, title } = post;
  return (
    <div className="flex gap-2">
      {status === 'hidden' ? (
        <ReasonButton
          label={t('unhide.label')}
          accessibleLabel={t('unhide.named', { name: title })}
          title={t('unhide.title')}
          description={t('unhide.description')}
          action={(reason) => setPostHidden(id, false, reason)}
        />
      ) : (
        <ReasonButton
          label={t('hide.label')}
          accessibleLabel={t('hide.named', { name: title })}
          title={t('hide.title')}
          description={t('hide.description')}
          action={(reason) => setPostHidden(id, true, reason)}
        />
      )}
      <ActionButton
        destructive
        label={t('remove.label')}
        accessibleLabel={t('remove.named', { name: title })}
        title={t('remove.post.title')}
        description={t('remove.post.description')}
        action={() => removeContent('posts', id)}
      />
    </div>
  );
};
