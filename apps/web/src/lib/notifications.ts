import { call, json, request, retryList } from '@blueprint/app/api-error';
import { postHref } from '@blueprint/app/board-api';
import {
  commentOnPostSchema,
  notificationListSchema,
  type Notification,
  type ReadNotifications,
} from '@blueprint/schema';
import {
  queryOptions,
  useMutation,
  useQueryClient,
} from '@tanstack/react-query';

import { POSTS_PATH } from './routes';

const NOTIFICATIONS = '/api/backend/api/v1/users/me/notifications';

/** The member's latest notifications; keyed by member, so the next account in this tab does not see the cached list. */
export const notificationsQuery = (memberId: string) =>
  queryOptions({
    queryKey: ['notifications', memberId],
    queryFn: () =>
      call(
        'GET /api/v1/users/me/notifications',
        NOTIFICATIONS,
        notificationListSchema,
      ),
    retry: retryList,
  });

export const unreadIds = (notifications: Notification[]) =>
  notifications.filter(({ readAt }) => !readAt).map(({ id }) => id);

/** Marks notifications as read, then refreshes the list and the count in the header. */
export const useMarkRead = (memberId: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (ids: string[]) => {
      const body: ReadNotifications = { ids };
      await request(
        'POST /api/v1/users/me/notifications/read',
        `${NOTIFICATIONS}/read`,
        json(body),
      );
    },
    // Here and not at the call: opening a notification leaves the list before the answer.
    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: notificationsQuery(memberId).queryKey,
      }),
  });
};

/** The post a notification is about; null for a kind or payload this app does not know. */
export const commentedPostHref = ({ kind, payload }: Notification) => {
  if (kind !== 'COMMENT_ON_POST') {
    return null;
  }
  const comment = commentOnPostSchema.safeParse(payload);
  return comment.success ? postHref(POSTS_PATH, comment.data.postId) : null;
};
