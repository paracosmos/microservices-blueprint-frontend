import { editPostHref } from '@blueprint/app/board-api';
import type { AdminPostSummary } from '@blueprint/schema';
import { buttonVariants } from '@blueprint/ui/components/button';
import Link from 'next/link';
import { useTranslations } from 'next-intl';

import { ActionButton, ReasonButton } from '@/components/reason-dialog';
import { dismissReports, removeContent, setPostHidden } from '@/lib/admin-api';
import { POSTS_PATH } from '@/lib/routes';

import { postStatus } from './post-status';

/** Editing, hiding, showing again and deleting; a deleted post has no way back. */
export const PostActions = ({ post }: { post: AdminPostSummary }) => {
  const t = useTranslations();
  const status = postStatus(post);
  if (status === 'deleted') {
    return null;
  }
  const { id, title, openReports } = post;
  const reported = openReports > 0;
  return (
    <div className="flex flex-wrap gap-2">
      <Link
        href={editPostHref(POSTS_PATH, id)}
        aria-label={t('edit.named', { name: title })}
        className={buttonVariants({ variant: 'outline', size: 'sm' })}
      >
        {t('edit.label')}
      </Link>
      {status === 'hidden' && reported && (
        <ReasonButton
          label={t('keepHidden.label')}
          accessibleLabel={t('keepHidden.named', { name: title })}
          title={t('keepHidden.title')}
          description={t('keepHidden.description')}
          action={(reason) => setPostHidden(id, true, reason)}
        />
      )}
      {status === 'hidden' && !reported && (
        <ReasonButton
          label={t('unhide.label')}
          accessibleLabel={t('unhide.named', { name: title })}
          title={t('unhide.title')}
          description={t('unhide.description')}
          action={(reason) => setPostHidden(id, false, reason)}
        />
      )}
      {status === 'visible' && (
        <ReasonButton
          label={t('hide.label')}
          accessibleLabel={t('hide.named', { name: title })}
          title={t('hide.title')}
          description={t('hide.description')}
          action={(reason) => setPostHidden(id, true, reason)}
        />
      )}
      {reported && (
        <ReasonButton
          label={t('dismiss.label')}
          accessibleLabel={t('dismiss.named', { name: title })}
          title={t('dismiss.title')}
          description={t(`dismiss.${status}`)}
          action={(reason) => dismissReports(id, reason)}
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
