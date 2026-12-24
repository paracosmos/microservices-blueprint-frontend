'use client';

import type { UseQueryResult } from '@tanstack/react-query';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { useRef } from 'react';

import type { PostPage } from '@blueprint/schema';
import { Button } from '@blueprint/ui/components/button';
import { Skeleton } from '@blueprint/ui/components/skeleton';

import { isRateLimited, isUnavailable } from './api-error';
import { AuthorPhoto } from './author-photo';
import {
  boardKeys,
  fetchPosts,
  PAGE_SIZE,
  postHref,
  searchPosts,
} from './board-api';
import {
  ListError,
  ListFooter,
  PeriodFilter,
  SearchBox,
  SelectFilter,
} from './list-controls';
import { isFiltered, type ListRules } from './list-query';
import { useBoardFormat } from './use-board-format';
import { usePagedList } from './use-paged-list';

const SORTS = [
  { value: 'createdAt,desc', label: 'newest' },
  { value: 'createdAt,asc', label: 'oldest' },
] as const;
const LIST_MAX_PAGE = 1000;
/** Search serves its first 1000 matches only. */
const SEARCH_MAX_PAGE = 1000 / PAGE_SIZE - 1;

const rulesOf = (searchable: boolean): ListRules => ({
  sorts: SORTS.map((sort) => sort.value),
  defaultSort: SORTS[0].value,
  searchable,
  maxPage: (q) => (q ? SEARCH_MAX_PAGE : LIST_MAX_PAGE),
});

interface PostListProps {
  /** Path that post ids are appended to; without it the titles are plain text. */
  basePath?: string;
  /** Whether the backend has its search engine on. */
  searchable?: boolean;
  /** Whether the reader has a session, as the server page saw it. */
  signedIn: boolean;
}

/** Posts one page at a time; the address holds the search, dates, sort and page. */
export const PostList = ({
  basePath,
  searchable = false,
  signedIn,
}: PostListProps) => {
  const t = useTranslations();
  const rules = rulesOf(searchable);
  const searchBox = useRef<HTMLInputElement>(null);
  const list = usePagedList({
    rules,
    keyOf: boardKeys.list,
    fetchPage: (query) =>
      query.q ? searchPosts(query) : fetchPosts(query, signedIn),
  });
  const { query, setFilter } = list;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        {searchable && (
          <SearchBox
            label={t('posts.search')}
            value={query.q}
            inputRef={searchBox}
            onSearch={(q) => setFilter({ q })}
          />
        )}
        <PeriodFilter from={query.from} to={query.to} onApply={setFilter} />
        {!query.q && (
          <SelectFilter
            label={t('list.sort')}
            value={query.sort}
            options={SORTS.map(({ value, label }) => ({
              value,
              label: t(`posts.${label}`),
            }))}
            onSelect={(sort) => setFilter({ sort })}
          />
        )}
      </div>
      {list.refusal ? (
        <p role="alert" className="text-sm text-destructive">
          {t(list.refusal)}
        </p>
      ) : (
        <PostRows
          posts={list.rows}
          basePath={basePath}
          searching={query.q !== ''}
          filtered={isFiltered(query)}
          loading={list.loading}
          onClearSearch={() => {
            setFilter({ q: '' });
            searchBox.current?.focus();
          }}
        />
      )}
      <ListFooter
        countLabel={(count) => t('posts.count', { count })}
        list={list}
      />
    </div>
  );
};

interface PostRowsProps {
  posts: UseQueryResult<PostPage>;
  basePath?: string;
  searching: boolean;
  filtered: boolean;
  loading: boolean;
  onClearSearch: () => void;
}

const PostRows = ({
  posts,
  basePath,
  searching,
  filtered,
  loading,
  onClearSearch,
}: PostRowsProps) => {
  const t = useTranslations();
  const format = useBoardFormat();
  if (loading || posts.isPending) {
    return <Skeleton className="h-24 w-full" />;
  }
  if (posts.isError) {
    if (searching && isUnavailable(posts.error)) {
      return (
        <ListError
          message={t('posts.searchUnavailable')}
          action={
            <Button variant="outline" size="sm" onClick={onClearSearch}>
              {t('posts.clearSearch')}
            </Button>
          }
        />
      );
    }
    return (
      <ListError
        message={
          isRateLimited(posts.error)
            ? t('posts.rateLimited')
            : t('posts.loadFailed')
        }
        action={
          <Button variant="outline" size="sm" onClick={() => posts.refetch()}>
            {t('list.retry')}
          </Button>
        }
      />
    );
  }
  if (posts.data.items.length === 0) {
    return (
      <p className="text-muted-foreground">
        {filtered ? t('posts.noMatch') : t('posts.empty')}
      </p>
    );
  }
  return (
    <ul
      className="divide-y rounded-lg border aria-busy:opacity-60"
      aria-busy={posts.isPlaceholderData}
      data-testid="post-list"
    >
      {posts.data.items.map((post) => (
        <li key={post.id} className="flex items-center gap-3 px-4 py-3">
          <AuthorPhoto
            name={format.author(post.authorId, post.authorNickname)}
            url={post.authorAvatarUrl}
          />
          <div className="flex min-w-0 flex-col gap-1 wrap-anywhere">
            {basePath ? (
              <Link
                href={postHref(basePath, post.id)}
                className="font-medium hover:underline"
              >
                {post.title}
              </Link>
            ) : (
              <span className="font-medium">{post.title}</span>
            )}
            <span className="text-xs text-muted-foreground">
              {format.author(post.authorId, post.authorNickname)} ·{' '}
              {format.date(post.createdAt)} ·{' '}
              {t('posts.likes', { count: post.likeCount })}
            </span>
          </div>
        </li>
      ))}
    </ul>
  );
};
