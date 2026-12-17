'use client';

import { useQuery, type UseQueryResult } from '@tanstack/react-query';
import Link from 'next/link';
import { useEffect, useRef } from 'react';

import type { PostPage } from '@blueprint/schema';
import { Button } from '@blueprint/ui/components/button';
import { Skeleton } from '@blueprint/ui/components/skeleton';

import {
  authorLabel,
  boardKeys,
  fetchPosts,
  formatDate,
  isRateLimited,
  isUnavailable,
  PAGE_SIZE,
  postHref,
  retryList,
  searchPosts,
} from './board-api';
import {
  ListError,
  Pager,
  PeriodFilter,
  SearchBox,
  SelectFilter,
} from './list-controls';
import {
  isFiltered,
  isPeriodReversed,
  isSameList,
  type ListRules,
} from './list-query';
import { useListQuery } from './use-list-query';

const SORTS = [
  { value: 'createdAt,desc', label: '최신순' },
  { value: 'createdAt,asc', label: '오래된순' },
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
}

/** Posts one page at a time; the address holds the search, dates, sort and page. */
export const PostList = ({ basePath, searchable = false }: PostListProps) => {
  const rules = rulesOf(searchable);
  const { query, setFilter, setPage, replacePage } = useListQuery(rules);
  const searchBox = useRef<HTMLInputElement>(null);
  const reversed = isPeriodReversed(query);
  const queryKey = boardKeys.list(query);
  const posts = useQuery({
    queryKey,
    queryFn: () => (query.q ? searchPosts(query) : fetchPosts(query)),
    enabled: !reversed,
    // Rows stay while paging; under other conditions they would be wrong.
    placeholderData: (shown, last) => {
      const before = last?.queryKey.at(-1);
      return typeof before === 'object' && isSameList(before, query)
        ? shown
        : undefined;
    },
    retry: retryList,
  });

  const total = posts.data?.totalElements ?? 0;
  const lastPage = Math.min(
    Math.max(0, Math.ceil(total / PAGE_SIZE) - 1),
    rules.maxPage(query.q),
  );
  // Posts removed elsewhere can leave this page empty; a placeholder may be old.
  const pastEnd =
    posts.isSuccess && !posts.isPlaceholderData && query.page > lastPage;
  const settled = !reversed && posts.isSuccess && !pastEnd;
  useEffect(() => {
    if (pastEnd) {
      replacePage(lastPage);
    }
  }, [pastEnd, lastPage, replacePage]);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        {searchable && (
          <SearchBox
            label="게시글 검색"
            value={query.q}
            inputRef={searchBox}
            onSearch={(q) => setFilter({ q })}
          />
        )}
        <PeriodFilter from={query.from} to={query.to} onApply={setFilter} />
        {!query.q && (
          <SelectFilter
            label="정렬"
            value={query.sort}
            options={SORTS}
            onSelect={(sort) => setFilter({ sort })}
          />
        )}
      </div>
      {reversed ? (
        <p role="alert" className="text-sm text-destructive">
          시작일이 종료일보다 늦습니다.
        </p>
      ) : (
        <PostRows
          posts={posts}
          basePath={basePath}
          searching={query.q !== ''}
          filtered={isFiltered(query)}
          loading={posts.isPending || pastEnd}
          onClearSearch={() => {
            setFilter({ q: '' });
            searchBox.current?.focus();
          }}
        />
      )}
      <div className="flex items-center justify-between text-sm text-muted-foreground">
        <span role="status">
          {settled &&
            `게시글 ${total}개 · ${posts.data.page + 1}/${lastPage + 1}쪽`}
        </span>
        {settled && (
          <Pager page={query.page} lastPage={lastPage} onPage={setPage} />
        )}
      </div>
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
  if (loading || posts.isPending) {
    return <Skeleton className="h-24 w-full" />;
  }
  if (posts.isError) {
    if (searching && isUnavailable(posts.error)) {
      return (
        <ListError
          message="지금은 검색을 쓸 수 없습니다."
          action={
            <Button variant="outline" size="sm" onClick={onClearSearch}>
              검색어 지우기
            </Button>
          }
        />
      );
    }
    return (
      <ListError
        message={
          isRateLimited(posts.error)
            ? '요청이 많습니다. 잠시 뒤 다시 시도해 주세요.'
            : '게시글을 불러오지 못했습니다.'
        }
        action={
          <Button variant="outline" size="sm" onClick={() => posts.refetch()}>
            다시 시도
          </Button>
        }
      />
    );
  }
  if (posts.data.items.length === 0) {
    return (
      <p className="text-muted-foreground">
        {filtered
          ? '조건에 맞는 게시글이 없습니다.'
          : '아직 게시글이 없습니다.'}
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
        <li key={post.id} className="flex flex-col gap-1 px-4 py-3">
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
            {authorLabel(post.authorId, post.authorNickname)} ·{' '}
            {formatDate(post.createdAt)}
          </span>
        </li>
      ))}
    </ul>
  );
};
