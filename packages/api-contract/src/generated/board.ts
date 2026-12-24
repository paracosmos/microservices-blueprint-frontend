// Generated from openapi/board.json by scripts/generate.mjs. Do not edit.

export interface paths {
    "/api/v1/admin/audit/content": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** @description What administrators changed about posts, comments and files, newest first. */
        get: operations["list_content_audit"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/admin/comments": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** @description Lists comments, deleted ones and those of hidden or deleted posts included. Sorted by `createdAt`; newest first (`createdAt,desc`) by default. */
        get: operations["admin_list_comments"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/admin/comments/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        delete: operations["admin_delete_comment"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/admin/files": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** @description Lists files, unconfirmed and deleted ones included, also while file storage is off. Sorted by `createdAt`; newest first (`createdAt,desc`) by default. */
        get: operations["admin_list_files"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/admin/files/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        /** @description Deletes the stored object, then the record. Posts that show the file keep a broken image. */
        delete: operations["admin_delete_file"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/admin/posts": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** @description Lists posts, hidden and deleted ones included. Sorted by `createdAt`; newest first (`createdAt,desc`) by default. */
        get: operations["admin_list_posts"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/admin/posts/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** @description Any post with its content, also a hidden or deleted one. */
        get: operations["admin_get_post"];
        /** @description Replaces title and content of anyone's post, also a hidden one, which stays hidden. The author stays the same. */
        put: operations["admin_update_post"];
        post?: never;
        delete: operations["admin_delete_post"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/admin/posts/{id}/hide": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** @description Everyone else, the author included, gets 404 until the post is shown again. A hidden post stays hidden. Its open reports are settled. */
        post: operations["hide_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/admin/posts/{id}/reports/dismiss": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** @description Settles the open reports of a post and shows it again if they hid it. Without open reports nothing changes: a post an administrator hid, or whose reporters were purged, is shown with unhide. */
        post: operations["dismiss_reports"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/admin/posts/{id}/unhide": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** @description Shows a hidden post again and settles its open reports. A visible post stays as is. */
        post: operations["unhide_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/files/presign": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** @description Reserves an upload. Send the file to uploadUrl with method and every header in headers, then call the callback. */
        post: operations["presign_upload"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/files/presign/{id}/callback": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** @description Checks the stored object (size and type) and activates the file. A rejected object is deleted and the file stays pending. */
        post: operations["confirm_upload"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/files/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        delete: operations["remove_file"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/me/likes": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** @description Which of the given posts the member likes. Answered privately (Cache-Control private). */
        get: operations["liked_posts"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/posts": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** @description Sorted by `createdAt`; newest first (`createdAt,desc`) by default. */
        get: operations["list_posts"];
        put?: never;
        post: operations["create_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/posts/search": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["search_posts"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/posts/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["get_post"];
        put: operations["update_post"];
        post?: never;
        delete: operations["delete_post"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/posts/{id}/comments": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** @description Sorted by `createdAt`; oldest first (`createdAt,asc`) by default. */
        get: operations["list_comments"];
        put?: never;
        post: operations["add_comment"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/posts/{id}/like": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /** @description Idempotent: liking a liked post changes nothing. */
        put: operations["like_post"];
        post?: never;
        /** @description Idempotent: taking back a like that is not there changes nothing. Works on a post hidden since. */
        delete: operations["unlike_post"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/posts/{id}/reports": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** @description Reports a post to the administrators. Reports from enough members hide it until one decides. A member's first report counts; repeating it changes nothing. */
        post: operations["report_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/posts/{postId}/comments/{commentId}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        delete: operations["delete_comment"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
}
export type webhooks = Record<string, never>;
export interface components {
    schemas: {
        AddComment: {
            body: string;
        };
        AdminCommentResponse: {
            authorId: string;
            /** @description As in `PostResponse`. */
            authorNickname?: string | null;
            body: string;
            /** Format: int64 */
            createdAt: number;
            /** Format: int64 */
            deletedAt?: number | null;
            id: string;
            postId: string;
        };
        AdminFileResponse: {
            /** Format: int64 */
            createdAt: number;
            /** Format: int64 */
            deletedAt?: number | null;
            fileName: string;
            id: string;
            mimeType: string;
            ownerId: string;
            /** Format: int64 */
            size: number;
            /** @description `pending`, `active` or `deleted`. */
            status: string;
            /** @description Null for a deleted file, and while file storage is off. */
            url?: string | null;
        };
        AdminPostResponse: components["schemas"]["AdminPostSummaryResponse"] & {
            content: string;
            /** @description The open reports by reason, most first. */
            reportReasons: components["schemas"]["ReportReasonResponse"][];
        };
        AdminPostSummaryResponse: {
            authorId: string;
            /** @description As in `PostResponse`. */
            authorNickname?: string | null;
            /** Format: int64 */
            createdAt: number;
            /** Format: int64 */
            deletedAt?: number | null;
            /** Format: int64 */
            hiddenAt?: number | null;
            id: string;
            /**
             * Format: int64
             * @description Members' reports no administrator has dealt with.
             */
            openReports: number;
            title: string;
        };
        AuditEntryResponse: {
            action: string;
            actorId: string;
            createdAt: string;
            /** @description What else is known about the change, such as the reason. */
            detail: Record<string, never>;
            id: string;
            targetId: string;
            targetType: string;
        };
        CommentResponse: {
            /** @description The author's photo; null as for the nickname, or when there is none. */
            authorAvatarUrl?: string | null;
            authorId: string;
            /** @description As in [`PostResponse`]. */
            authorNickname?: string | null;
            body: string;
            /** Format: int64 */
            createdAt: number;
            id: string;
        };
        FileResponse: {
            fileId: string;
            fileName: string;
            mimeType: string;
            /** Format: int64 */
            size: number;
            url: string;
        };
        LikedResponse: {
            /** @description The asked posts the member likes, in the order asked; missing, hidden and deleted posts are left out. */
            postIds: string[];
        };
        PageResponse_AdminCommentResponse: {
            items: {
                authorId: string;
                /** @description As in `PostResponse`. */
                authorNickname?: string | null;
                body: string;
                /** Format: int64 */
                createdAt: number;
                /** Format: int64 */
                deletedAt?: number | null;
                id: string;
                postId: string;
            }[];
            /** Format: int64 */
            page: number;
            /** Format: int64 */
            size: number;
            /** Format: int64 */
            totalElements: number;
        };
        PageResponse_AdminFileResponse: {
            items: {
                /** Format: int64 */
                createdAt: number;
                /** Format: int64 */
                deletedAt?: number | null;
                fileName: string;
                id: string;
                mimeType: string;
                ownerId: string;
                /** Format: int64 */
                size: number;
                /** @description `pending`, `active` or `deleted`. */
                status: string;
                /** @description Null for a deleted file, and while file storage is off. */
                url?: string | null;
            }[];
            /** Format: int64 */
            page: number;
            /** Format: int64 */
            size: number;
            /** Format: int64 */
            totalElements: number;
        };
        PageResponse_AdminPostSummaryResponse: {
            items: {
                authorId: string;
                /** @description As in `PostResponse`. */
                authorNickname?: string | null;
                /** Format: int64 */
                createdAt: number;
                /** Format: int64 */
                deletedAt?: number | null;
                /** Format: int64 */
                hiddenAt?: number | null;
                id: string;
                /**
                 * Format: int64
                 * @description Members' reports no administrator has dealt with.
                 */
                openReports: number;
                title: string;
            }[];
            /** Format: int64 */
            page: number;
            /** Format: int64 */
            size: number;
            /** Format: int64 */
            totalElements: number;
        };
        PageResponse_AuditEntryResponse: {
            items: {
                action: string;
                actorId: string;
                createdAt: string;
                /** @description What else is known about the change, such as the reason. */
                detail: Record<string, never>;
                id: string;
                targetId: string;
                targetType: string;
            }[];
            /** Format: int64 */
            page: number;
            /** Format: int64 */
            size: number;
            /** Format: int64 */
            totalElements: number;
        };
        PageResponse_CommentResponse: {
            items: {
                /** @description The author's photo; null as for the nickname, or when there is none. */
                authorAvatarUrl?: string | null;
                authorId: string;
                /** @description As in [`PostResponse`]. */
                authorNickname?: string | null;
                body: string;
                /** Format: int64 */
                createdAt: number;
                id: string;
            }[];
            /** Format: int64 */
            page: number;
            /** Format: int64 */
            size: number;
            /** Format: int64 */
            totalElements: number;
        };
        PageResponse_PostResponse: {
            items: {
                /** @description The author's photo; null as for the nickname, or when there is none. */
                authorAvatarUrl?: string | null;
                authorId: string;
                /**
                 * @description The author's current nickname; null when the author withdrew, was
                 *     purged, or is not known to board yet (eventually consistent).
                 */
                authorNickname?: string | null;
                content: string;
                /** Format: int64 */
                createdAt: number;
                id: string;
                /**
                 * Format: int64
                 * @description Members who like the post. Guests may see a value up to about a minute old (shared cache).
                 */
                likeCount: number;
                title: string;
            }[];
            /** Format: int64 */
            page: number;
            /** Format: int64 */
            size: number;
            /** Format: int64 */
            totalElements: number;
        };
        PageResponse_SearchHit: {
            items: {
                /** @description The author's photo, as in the post list. */
                authorAvatarUrl?: string | null;
                authorId: string;
                /** @description The author's current nickname, as in the post list. */
                authorNickname?: string | null;
                content: string;
                /** Format: int64 */
                createdAt: number;
                id: string;
                /** Format: int64 */
                likeCount: number;
                title: string;
            }[];
            /** Format: int64 */
            page: number;
            /** Format: int64 */
            size: number;
            /** Format: int64 */
            totalElements: number;
        };
        PostBody: {
            content: string;
            title: string;
        };
        PostResponse: {
            /** @description The author's photo; null as for the nickname, or when there is none. */
            authorAvatarUrl?: string | null;
            authorId: string;
            /**
             * @description The author's current nickname; null when the author withdrew, was
             *     purged, or is not known to board yet (eventually consistent).
             */
            authorNickname?: string | null;
            content: string;
            /** Format: int64 */
            createdAt: number;
            id: string;
            /**
             * Format: int64
             * @description Members who like the post. Guests may see a value up to about a minute old (shared cache).
             */
            likeCount: number;
            title: string;
        };
        PresignRequest: {
            contentType: string;
            fileName: string;
            /** Format: int64 */
            size: number;
        };
        PresignResponse: {
            /** Format: int64 */
            expiresIn: number;
            fileId: string;
            headers: {
                [key: string]: string;
            };
            method: string;
            uploadUrl: string;
            url: string;
        };
        Problem: {
            detail?: string | null;
            /** Format: int32 */
            status: number;
            title: string;
            type: string;
        };
        ReasonRequest: {
            /**
             * @description 1 to 500 characters, kept in the audit log for good: no names or
             *     contact details.
             */
            reason: string;
        };
        ReportPost: {
            /** @description `spam`, `abuse`, `sexual`, `privacy`, `illegal` or `other`. */
            reason: string;
        };
        ReportReasonResponse: {
            /** Format: int64 */
            count: number;
            /** @description As in `ReportPost`. */
            reason: string;
        };
        /** @description A post found by search, read from the database. */
        SearchHit: {
            /** @description The author's photo, as in the post list. */
            authorAvatarUrl?: string | null;
            authorId: string;
            /** @description The author's current nickname, as in the post list. */
            authorNickname?: string | null;
            content: string;
            /** Format: int64 */
            createdAt: number;
            id: string;
            /** Format: int64 */
            likeCount: number;
            title: string;
        };
    };
    responses: never;
    parameters: never;
    requestBodies: never;
    headers: never;
    pathItems: never;
}
export type $defs = Record<string, never>;
export interface operations {
    list_content_audit: {
        parameters: {
            query?: {
                /** @description Page number from 0, at most 1000. */
                page?: number;
                /** @description Items on a page, at most 100; 0 means 20. */
                size?: number;
                /** @description Only changes by this administrator. */
                actorId?: string;
                /** @description Only changes of this member, post, comment, file or terms version. */
                targetId?: string;
                /** @description Only this action, for example `member.suspend`. */
                action?: string;
                /** @description First day, `YYYY-MM-DD` (UTC), inclusive. */
                from?: string;
                /** @description Last day, `YYYY-MM-DD` (UTC), inclusive. */
                to?: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PageResponse_AuditEntryResponse"];
                };
            };
            /** @description invalid page or date */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["Problem"];
                };
            };
            /** @description Unauthorized */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["Problem"];
                };
            };
            /** @description not an admin, or the admin withdrew or was suspended */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["Problem"];
                };
            };
            /** @description the member check is unavailable */
            503: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["Problem"];
                };
            };
        };
    };
    admin_list_comments: {
        parameters: {
            query?: {
                /** @description Page number from 0, at most 1000. */
                page?: number;
                /** @description Items on a page, at most 100; 0 means 20. */
                size?: number;
                /** @description `visible` or `deleted`: the comment's own state, whatever happened to its post. */
                status?: string;
                postId?: string;
                authorId?: string;
                /** @description Part of the comment, at most 100 characters, case ignored. */
                q?: string;
                /** @description First day, `YYYY-MM-DD` (UTC), inclusive. */
                from?: string;
                /** @description Last day, `YYYY-MM-DD` (UTC), inclusive. */
                to?: string;
                /** @description `<field>,asc` or `<field>,desc`. */
                sort?: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PageResponse_AdminCommentResponse"];
                };
            };
            /** @description invalid page, text, filter, date or sort */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["Problem"];
                };
            };
            /** @description Unauthorized */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["Problem"];
                };
            };
            /** @description not an admin, or the admin withdrew or was suspended */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["Problem"];
                };
            };
            /** @description the member check is unavailable */
            503: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["Problem"];
                };
            };
        };
    };
    admin_delete_comment: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                /** @description comment id */
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description No Content */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Unauthorized */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["Problem"];
                };
            };
            /** @description not an admin, or the admin withdrew or was suspended */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["Problem"];
                };
            };
            /** @description Not Found */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["Problem"];
                };
            };
            /** @description the member check is unavailable */
            503: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["Problem"];
                };
            };
        };
    };
    admin_list_files: {
        parameters: {
            query?: {
                /** @description Page number from 0, at most 1000. */
                page?: number;
                /** @description Items on a page, at most 100; 0 means 20. */
                size?: number;
                /** @description `pending`, `active` or `deleted`. */
                status?: string;
                ownerId?: string;
                /** @description First day, `YYYY-MM-DD` (UTC), inclusive. */
                from?: string;
                /** @description Last day, `YYYY-MM-DD` (UTC), inclusive. */
                to?: string;
                /** @description `<field>,asc` or `<field>,desc`. */
                sort?: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PageResponse_AdminFileResponse"];
                };
            };
            /** @description invalid page, filter, date or sort */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["Problem"];
                };
            };
            /** @description Unauthorized */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["Problem"];
                };
            };
            /** @description not an admin, or the admin withdrew or was suspended */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["Problem"];
                };
            };
            /** @description the member check is unavailable */
            503: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["Problem"];
                };
            };
        };
    };
    admin_delete_file: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                /** @description file id */
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description No Content */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Unauthorized */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["Problem"];
                };
            };
            /** @description not an admin, or the admin withdrew or was suspended */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["Problem"];
                };
            };
            /** @description Not Found */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["Problem"];
                };
            };
            /** @description the member check or file storage is unavailable, or file storage is off */
            503: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["Problem"];
                };
            };
        };
    };
    admin_list_posts: {
        parameters: {
            query?: {
                /** @description Page number from 0, at most 1000. */
                page?: number;
                /** @description Items on a page, at most 100; 0 means 20. */
                size?: number;
                /** @description `visible`, `hidden` or `deleted` (also when hidden as well). */
                status?: string;
                /** @description `true`: only posts with open reports, deleted ones left out. */
                reported?: string;
                authorId?: string;
                /** @description Part of the title, at most 100 characters, case ignored. */
                q?: string;
                /** @description First day, `YYYY-MM-DD` (UTC), inclusive. */
                from?: string;
                /** @description Last day, `YYYY-MM-DD` (UTC), inclusive. */
                to?: string;
                /** @description `<field>,asc` or `<field>,desc`. */
                sort?: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PageResponse_AdminPostSummaryResponse"];
                };
            };
            /** @description invalid page, text, filter, date or sort */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["Problem"];
                };
            };
            /** @description Unauthorized */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["Problem"];
                };
            };
            /** @description not an admin, or the admin withdrew or was suspended */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["Problem"];
                };
            };
            /** @description the member check is unavailable */
            503: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["Problem"];
                };
            };
        };
    };
    admin_get_post: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                /** @description post id */
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AdminPostResponse"];
                };
            };
            /** @description Unauthorized */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["Problem"];
                };
            };
            /** @description not an admin, or the admin withdrew or was suspended */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["Problem"];
                };
            };
            /** @description Not Found */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["Problem"];
                };
            };
            /** @description the member check is unavailable */
            503: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["Problem"];
                };
            };
        };
    };
    admin_update_post: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                /** @description post id */
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["PostBody"];
            };
        };
        responses: {
            /** @description No Content */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description invalid title or content */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["Problem"];
                };
            };
            /** @description Unauthorized */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["Problem"];
                };
            };
            /** @description not an admin, or the admin withdrew or was suspended */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["Problem"];
                };
            };
            /** @description no such post, or deleted */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["Problem"];
                };
            };
            /** @description the member check is unavailable */
            503: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["Problem"];
                };
            };
        };
    };
    admin_delete_post: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                /** @description post id */
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description No Content */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Unauthorized */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["Problem"];
                };
            };
            /** @description not an admin, or the admin withdrew or was suspended */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["Problem"];
                };
            };
            /** @description Not Found */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["Problem"];
                };
            };
            /** @description the member check is unavailable */
            503: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["Problem"];
                };
            };
        };
    };
    hide_post: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                /** @description post id */
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ReasonRequest"];
            };
        };
        responses: {
            /** @description No Content */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description invalid reason */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["Problem"];
                };
            };
            /** @description Unauthorized */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["Problem"];
                };
            };
            /** @description not an admin, or the admin withdrew or was suspended */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["Problem"];
                };
            };
            /** @description no such post, or deleted */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["Problem"];
                };
            };
            /** @description the member check is unavailable */
            503: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["Problem"];
                };
            };
        };
    };
    dismiss_reports: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                /** @description post id */
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ReasonRequest"];
            };
        };
        responses: {
            /** @description No Content */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description invalid reason */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["Problem"];
                };
            };
            /** @description Unauthorized */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["Problem"];
                };
            };
            /** @description not an admin, or the admin withdrew or was suspended */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["Problem"];
                };
            };
            /** @description no such post, or deleted */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["Problem"];
                };
            };
            /** @description the member check is unavailable */
            503: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["Problem"];
                };
            };
        };
    };
    unhide_post: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                /** @description post id */
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ReasonRequest"];
            };
        };
        responses: {
            /** @description No Content */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description invalid reason */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["Problem"];
                };
            };
            /** @description Unauthorized */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["Problem"];
                };
            };
            /** @description not an admin, or the admin withdrew or was suspended */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["Problem"];
                };
            };
            /** @description no such post, or deleted */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["Problem"];
                };
            };
            /** @description the member check is unavailable */
            503: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["Problem"];
                };
            };
        };
    };
    presign_upload: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["PresignRequest"];
            };
        };
        responses: {
            /** @description Created */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PresignResponse"];
                };
            };
            /** @description Bad Request */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["Problem"];
                };
            };
            /** @description Unauthorized */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["Problem"];
                };
            };
            /** @description the member is withdrawn */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["Problem"];
                };
            };
            /** @description Content Too Large */
            413: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["Problem"];
                };
            };
            /** @description Unsupported Media Type */
            415: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["Problem"];
                };
            };
            /** @description the member check or file storage is unavailable, or file storage is off */
            503: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["Problem"];
                };
            };
        };
    };
    confirm_upload: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                /** @description file id */
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["FileResponse"];
                };
            };
            /** @description Bad Request */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["Problem"];
                };
            };
            /** @description Unauthorized */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["Problem"];
                };
            };
            /** @description the member is withdrawn */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["Problem"];
                };
            };
            /** @description Not Found */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["Problem"];
                };
            };
            /** @description Content Too Large */
            413: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["Problem"];
                };
            };
            /** @description Unsupported Media Type */
            415: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["Problem"];
                };
            };
            /** @description the member check or file storage is unavailable, or file storage is off */
            503: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["Problem"];
                };
            };
        };
    };
    remove_file: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                /** @description file id */
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description No Content */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Unauthorized */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["Problem"];
                };
            };
            /** @description the member is withdrawn */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["Problem"];
                };
            };
            /** @description Not Found */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["Problem"];
                };
            };
            /** @description the member check or file storage is unavailable, or file storage is off */
            503: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["Problem"];
                };
            };
        };
    };
    liked_posts: {
        parameters: {
            query?: {
                /** @description Post ids separated by commas, at most 50. */
                postIds?: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["LikedResponse"];
                };
            };
            /** @description no post ids, or more than 50 */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["Problem"];
                };
            };
            /** @description Unauthorized */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["Problem"];
                };
            };
        };
    };
    list_posts: {
        parameters: {
            query?: {
                /** @description Page number from 0, at most 1000. */
                page?: number;
                /** @description Items on a page, at most 100; 0 means 20. */
                size?: number;
                /** @description First day, `YYYY-MM-DD` (UTC), inclusive. */
                from?: string;
                /** @description Last day, `YYYY-MM-DD` (UTC), inclusive. */
                to?: string;
                /** @description `<field>,asc` or `<field>,desc`. */
                sort?: string;
            };
            header?: {
                /** @description ETag of a cached copy; a match answers 304 */
                "If-None-Match"?: string;
            };
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    /** @description public for guests, private for members */
                    "Cache-Control"?: string;
                    /** @description weak tag of the body */
                    ETag?: string;
                    Vary?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PageResponse_PostResponse"];
                };
            };
            /** @description Not Modified: the cached copy is current */
            304: {
                headers: {
                    "Cache-Control"?: string;
                    ETag?: string;
                    Vary?: string;
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Bad Request */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["Problem"];
                };
            };
        };
    };
    create_post: {
        parameters: {
            query?: never;
            header?: {
                /** @description A unique key, such as a UUID, as a Structured Fields string. A retry with the same key and request gets the first answer again; see docs/idempotency.md. */
                "Idempotency-Key"?: string;
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["PostBody"];
            };
        };
        responses: {
            /** @description Created */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PostResponse"];
                };
            };
            /** @description Bad Request */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["Problem"];
                };
            };
            /** @description Unauthorized */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["Problem"];
                };
            };
            /** @description the member is withdrawn */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["Problem"];
                };
            };
            /** @description a request with this Idempotency-Key is still running */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["Problem"];
                };
            };
            /** @description this Idempotency-Key was used for another request */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["Problem"];
                };
            };
            /** @description the member check is unavailable */
            503: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["Problem"];
                };
            };
        };
    };
    search_posts: {
        parameters: {
            query?: {
                /** @description Words to find, 1 to 100 characters. */
                q?: string;
                /** @description Page number from 0, at most 1000. */
                page?: number;
                /** @description Items on a page, at most 100; 0 means 20. */
                size?: number;
                /** @description First day, `YYYY-MM-DD` (UTC), inclusive. */
                from?: string;
                /** @description Last day, `YYYY-MM-DD` (UTC), inclusive. */
                to?: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PageResponse_SearchHit"];
                };
            };
            /** @description Bad Request */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["Problem"];
                };
            };
            /** @description search is off, switched off by its flag, or the engine does not answer; while the search circuit is open, Retry-After gives the seconds until it is tried again */
            503: {
                headers: {
                    /** @description Seconds until the search circuit lets a call through */
                    "Retry-After"?: number;
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["Problem"];
                };
            };
        };
    };
    get_post: {
        parameters: {
            query?: never;
            header?: {
                /** @description ETag of a cached copy; a match answers 304 */
                "If-None-Match"?: string;
            };
            path: {
                /** @description post id */
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    /** @description public for guests, private for members */
                    "Cache-Control"?: string;
                    /** @description weak tag of the body */
                    ETag?: string;
                    Vary?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PostResponse"];
                };
            };
            /** @description Not Modified: the cached copy is current */
            304: {
                headers: {
                    "Cache-Control"?: string;
                    ETag?: string;
                    Vary?: string;
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Not Found */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["Problem"];
                };
            };
        };
    };
    update_post: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                /** @description post id */
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["PostBody"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PostResponse"];
                };
            };
            /** @description Bad Request */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["Problem"];
                };
            };
            /** @description Unauthorized */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["Problem"];
                };
            };
            /** @description not the author, or the member is withdrawn */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["Problem"];
                };
            };
            /** @description Not Found */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["Problem"];
                };
            };
            /** @description the member check is unavailable */
            503: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["Problem"];
                };
            };
        };
    };
    delete_post: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                /** @description post id */
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description No Content */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Unauthorized */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["Problem"];
                };
            };
            /** @description not the author, or the member is withdrawn */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["Problem"];
                };
            };
            /** @description Not Found */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["Problem"];
                };
            };
            /** @description the member check is unavailable */
            503: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["Problem"];
                };
            };
        };
    };
    list_comments: {
        parameters: {
            query?: {
                /** @description Page number from 0, at most 1000. */
                page?: number;
                /** @description Items on a page, at most 100; 0 means 20. */
                size?: number;
                /** @description `<field>,asc` or `<field>,desc`. */
                sort?: string;
            };
            header?: {
                /** @description ETag of a cached copy; a match answers 304 */
                "If-None-Match"?: string;
            };
            path: {
                /** @description post id */
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    /** @description public for guests, private for members */
                    "Cache-Control"?: string;
                    /** @description weak tag of the body */
                    ETag?: string;
                    Vary?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PageResponse_CommentResponse"];
                };
            };
            /** @description Not Modified: the cached copy is current */
            304: {
                headers: {
                    "Cache-Control"?: string;
                    ETag?: string;
                    Vary?: string;
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Bad Request */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["Problem"];
                };
            };
            /** @description Not Found */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["Problem"];
                };
            };
        };
    };
    add_comment: {
        parameters: {
            query?: never;
            header?: {
                /** @description A unique key, such as a UUID, as a Structured Fields string. A retry with the same key and request gets the first answer again; see docs/idempotency.md. */
                "Idempotency-Key"?: string;
            };
            path: {
                /** @description post id */
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["AddComment"];
            };
        };
        responses: {
            /** @description Created */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CommentResponse"];
                };
            };
            /** @description Bad Request */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["Problem"];
                };
            };
            /** @description Unauthorized */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["Problem"];
                };
            };
            /** @description the member is withdrawn */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["Problem"];
                };
            };
            /** @description Not Found */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["Problem"];
                };
            };
            /** @description a request with this Idempotency-Key is still running */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["Problem"];
                };
            };
            /** @description this Idempotency-Key was used for another request */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["Problem"];
                };
            };
            /** @description the member check is unavailable */
            503: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["Problem"];
                };
            };
        };
    };
    like_post: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                /** @description post id */
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description No Content: the member likes the post */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Unauthorized */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["Problem"];
                };
            };
            /** @description the member is withdrawn */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["Problem"];
                };
            };
            /** @description Not Found */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["Problem"];
                };
            };
            /** @description the member check is unavailable, or the post is busy; only a busy post carries Retry-After */
            503: {
                headers: {
                    /** @description Seconds to wait before retrying a busy post */
                    "Retry-After"?: number;
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["Problem"];
                };
            };
        };
    };
    unlike_post: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                /** @description post id */
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description No Content: the member does not like the post */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Unauthorized */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["Problem"];
                };
            };
            /** @description the member is withdrawn */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["Problem"];
                };
            };
            /** @description no like to take back and no such post */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["Problem"];
                };
            };
            /** @description the member check is unavailable, or the post is busy; only a busy post carries Retry-After */
            503: {
                headers: {
                    /** @description Seconds to wait before retrying a busy post */
                    "Retry-After"?: number;
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["Problem"];
                };
            };
        };
    };
    report_post: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                /** @description post id */
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ReportPost"];
            };
        };
        responses: {
            /** @description No Content: the member reported the post */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description unknown reason */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["Problem"];
                };
            };
            /** @description Unauthorized */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["Problem"];
                };
            };
            /** @description the member's own post, or the member is withdrawn */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["Problem"];
                };
            };
            /** @description Not Found */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["Problem"];
                };
            };
            /** @description the member check is unavailable, or the post is busy; only a busy post carries Retry-After */
            503: {
                headers: {
                    /** @description Seconds to wait before retrying a busy post */
                    "Retry-After"?: number;
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["Problem"];
                };
            };
        };
    };
    delete_comment: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                /** @description post id */
                postId: string;
                /** @description comment id */
                commentId: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description No Content */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Unauthorized */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["Problem"];
                };
            };
            /** @description not the author, or the member is withdrawn */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["Problem"];
                };
            };
            /** @description no such post, or no such comment on it */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["Problem"];
                };
            };
            /** @description the member check is unavailable */
            503: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["Problem"];
                };
            };
        };
    };
}
