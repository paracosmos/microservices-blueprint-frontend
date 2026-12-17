'use client';

import { useSearchParams } from 'next/navigation';
import {
  useEffect,
  useId,
  useState,
  type ReactNode,
  type Ref,
  type SubmitEvent,
} from 'react';

import { Button } from '@blueprint/ui/components/button';
import { Input } from '@blueprint/ui/components/input';
import { Label } from '@blueprint/ui/components/label';
import {
  NativeSelect,
  NativeSelectOption,
} from '@blueprint/ui/components/native-select';

import { BAD_ID, isId, LAST_DATE } from './list-query';

/** An editable copy of a value; any change of the address drops the edit. */
const useDraft = (value: string) => {
  const address = useSearchParams().toString();
  const [edit, setEdit] = useState<{ address: string; text: string }>();
  const isCurrent = edit?.address === address;
  if (edit && !isCurrent) {
    setEdit(undefined);
  }
  useEffect(() => {
    // Going back at once can skip the address just left, so no change is seen above.
    const drop = () => setEdit(undefined);
    window.addEventListener('popstate', drop);
    return () => window.removeEventListener('popstate', drop);
  }, []);
  const setDraft = (text: string) => setEdit({ address, text });
  return [isCurrent ? edit.text : value, setDraft] as const;
};

interface SearchBoxProps {
  label: string;
  value: string;
  onSearch: (q: string) => void;
  inputRef?: Ref<HTMLInputElement>;
}

/** Searches on submit, not on every key: search is limited per minute. */
export const SearchBox = ({
  label,
  value,
  onSearch,
  inputRef,
}: SearchBoxProps) => {
  const [draft, setDraft] = useDraft(value);
  const submit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    onSearch(draft.trim());
  };
  return (
    <form role="search" onSubmit={submit} className="flex gap-2">
      <Input
        ref={inputRef}
        type="search"
        aria-label={label}
        placeholder={label}
        maxLength={100}
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
      />
      <Button type="submit" variant="outline">
        검색
      </Button>
    </form>
  );
};

interface IdFilterProps {
  label: string;
  value: string;
  onApply: (id: string) => void;
}

/** Narrows a list to one id, applied on submit. Anything else, such as an email, stays out of the address. */
export const IdFilter = ({ label, value, onApply }: IdFilterProps) => {
  const errorId = useId();
  const [draft, setDraft] = useDraft(value);
  // The text refused, so the message goes when the text does.
  const [refused, setRefused] = useState<string>();
  const isRefused = refused === draft;
  const submit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const id = draft.trim();
    const isValid = id === '' || isId(id);
    if (isValid) {
      onApply(id);
    } else {
      setRefused(draft);
    }
  };
  return (
    <form onSubmit={submit} className="flex flex-col gap-1">
      {isRefused && (
        <p id={errorId} role="alert" className="text-sm text-destructive">
          {BAD_ID}
        </p>
      )}
      <div className="flex gap-2">
        <Input
          aria-label={label}
          aria-invalid={isRefused}
          aria-describedby={isRefused ? errorId : undefined}
          placeholder={label}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
        />
        <Button type="submit" variant="outline">
          적용
        </Button>
      </div>
    </form>
  );
};

interface Period {
  from: string;
  to: string;
}

interface PeriodFilterProps extends Period {
  onApply: (period: Period) => void;
}

/** Whole UTC days, both included; applied together on submit. */
export const PeriodFilter = ({ from, to, onApply }: PeriodFilterProps) => {
  const id = useId();
  const [first, setFirst] = useDraft(from);
  const [last, setLast] = useDraft(to);
  const submit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    onApply({ from: first, to: last });
  };
  return (
    <form onSubmit={submit} className="flex flex-wrap items-end gap-2">
      <div className="flex flex-col gap-1">
        <Label htmlFor={`${id}-from`}>시작일(UTC)</Label>
        <Input
          id={`${id}-from`}
          type="date"
          max={LAST_DATE}
          value={first}
          onChange={(event) => setFirst(event.target.value)}
        />
      </div>
      <div className="flex flex-col gap-1">
        <Label htmlFor={`${id}-to`}>종료일(UTC)</Label>
        <Input
          id={`${id}-to`}
          type="date"
          max={LAST_DATE}
          value={last}
          onChange={(event) => setLast(event.target.value)}
        />
      </div>
      <Button type="submit" variant="outline">
        기간 적용
      </Button>
    </form>
  );
};

interface SelectFilterProps {
  label: string;
  value: string;
  options: readonly { value: string; label: string }[];
  onSelect: (value: string) => void;
}

export const SelectFilter = ({
  label,
  value,
  options,
  onSelect,
}: SelectFilterProps) => (
  <NativeSelect
    aria-label={label}
    value={value}
    onChange={(event) => onSelect(event.target.value)}
  >
    {options.map((option) => (
      <NativeSelectOption key={option.value} value={option.value}>
        {option.label}
      </NativeSelectOption>
    ))}
  </NativeSelect>
);

interface PagerProps {
  page: number;
  lastPage: number;
  onPage: (page: number) => void;
}

export const Pager = ({ page, lastPage, onPage }: PagerProps) => (
  <nav aria-label="페이지 이동" className="flex gap-2">
    <Button
      variant="outline"
      size="sm"
      disabled={page === 0}
      onClick={() => onPage(page - 1)}
    >
      이전
    </Button>
    <Button
      variant="outline"
      size="sm"
      disabled={page >= lastPage}
      onClick={() => onPage(page + 1)}
    >
      다음
    </Button>
  </nav>
);

interface ListFooterProps {
  /** What the list holds, for its count. */
  noun: string;
  list: {
    /** Null until the page shown is certain. */
    total: number | null;
    page: number;
    lastPage: number;
    setPage: (page: number) => void;
  };
}

export const ListFooter = ({ noun, list }: ListFooterProps) => (
  <div className="flex items-center justify-between text-sm text-muted-foreground">
    <span role="status">
      {list.total !== null &&
        `${noun} ${list.total}개 · ${list.page + 1}/${list.lastPage + 1}쪽`}
    </span>
    {list.total !== null && (
      <Pager page={list.page} lastPage={list.lastPage} onPage={list.setPage} />
    )}
  </div>
);

interface ListErrorProps {
  message: string;
  /** What the reader can do about it, usually a button. */
  action: ReactNode;
}

export const ListError = ({ message, action }: ListErrorProps) => (
  <div role="alert" className="flex items-center gap-2 text-sm">
    <span className="text-destructive">{message}</span>
    {action}
  </div>
);
