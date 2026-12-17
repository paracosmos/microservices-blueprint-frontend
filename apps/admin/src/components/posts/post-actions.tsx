import type { AdminPostSummary } from '@blueprint/schema';

import { ActionButton, ReasonButton } from '@/components/reason-dialog';
import { removeContent, setPostHidden } from '@/lib/admin-api';

import { postStatus } from './post-status';

/** Hiding, showing again and deleting; a deleted post has no way back. */
export const PostActions = ({ post }: { post: AdminPostSummary }) => {
  const status = postStatus(post);
  if (status === 'deleted') {
    return null;
  }
  const { id, title } = post;
  return (
    <div className="flex gap-2">
      {status === 'hidden' ? (
        <ReasonButton
          label="숨김 해제"
          accessibleLabel={`숨김 해제: ${title}`}
          title="이 글을 다시 보이게 할까요?"
          description="게시판과 검색에 다시 나옵니다."
          action={(reason) => setPostHidden(id, false, reason)}
        />
      ) : (
        <ReasonButton
          label="숨김"
          accessibleLabel={`숨김: ${title}`}
          title="이 글을 숨길까요?"
          description="작성자를 포함해 아무도 볼 수 없습니다. 나중에 해제할 수 있습니다. 글에 넣은 이미지는 주소를 아는 사람에게 계속 열리므로, 필요하면 파일에서 지우세요."
          action={(reason) => setPostHidden(id, true, reason)}
        />
      )}
      <ActionButton
        destructive
        label="삭제"
        accessibleLabel={`삭제: ${title}`}
        title="이 글을 삭제할까요?"
        description="되돌릴 수 없습니다. 잠시 막으려면 삭제 대신 숨기세요."
        action={() => removeContent('posts', id)}
      />
    </div>
  );
};
