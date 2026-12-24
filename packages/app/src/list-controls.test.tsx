import { renderCommon as render } from '@blueprint/i18n/testing';
import { fireEvent, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  IdFilter,
  PeriodFilter,
  SearchBox,
  SelectFilter,
} from './list-controls';

const address = vi.hoisted(() => ({ search: '' }));
vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams(address.search),
}));

afterEach(() => {
  address.search = '';
});

describe('list controls', () => {
  it('searches on submit only, with the text trimmed', async () => {
    const onSearch = vi.fn();
    render(<SearchBox label="검색어" value="" onSearch={onSearch} />);

    await userEvent.type(screen.getByRole('searchbox'), ' cat ');
    expect(onSearch).not.toHaveBeenCalled();
    await userEvent.keyboard('{Enter}');

    expect(onSearch).toHaveBeenCalledExactlyOnceWith('cat');
  });

  it('drops unsent edits when the address changes, even to the same values', async () => {
    const controls = () => (
      <>
        <SearchBox label="검색어" value="cat" onSearch={vi.fn()} />
        <PeriodFilter from="" to="2026-01-31" onApply={vi.fn()} />
      </>
    );
    const { rerender } = render(controls());
    await userEvent.type(screen.getByRole('searchbox'), 's and dogs');
    await userEvent.type(screen.getByLabelText('시작일(UTC)'), '2026-01-01');
    rerender(controls());
    expect(screen.getByRole('searchbox')).toHaveValue('cats and dogs');

    address.search = 'page=1';
    rerender(controls());

    expect(screen.getByRole('searchbox')).toHaveValue('cat');
    expect(screen.getByLabelText('시작일(UTC)')).toHaveValue('');
    expect(screen.getByLabelText('종료일(UTC)')).toHaveValue('2026-01-31');
  });

  it('drops an edit when the reader goes back before the new address was seen', async () => {
    render(<SearchBox label="검색어" value="cat" onSearch={vi.fn()} />);
    await userEvent.type(screen.getByRole('searchbox'), 's{Enter}');
    fireEvent.popState(window);
    expect(screen.getByRole('searchbox')).toHaveValue('cat');
  });

  it('refuses what is no id, until the text is dropped', async () => {
    const onApply = vi.fn();
    const control = <IdFilter label="작성자 id" value="" onApply={onApply} />;
    const { rerender } = render(control);
    await userEvent.type(screen.getByRole('textbox'), 'a@b.c{Enter}');
    expect(screen.getByRole('alert')).toHaveTextContent('id 형식이 아닙니다.');
    expect(onApply).not.toHaveBeenCalled();

    address.search = 'page=1';
    rerender(<IdFilter label="작성자 id" value="" onApply={onApply} />);
    expect(screen.getByRole('textbox')).toHaveValue('');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('applies both dates together', async () => {
    const onApply = vi.fn();
    render(<PeriodFilter from="" to="2026-01-31" onApply={onApply} />);

    await userEvent.type(screen.getByLabelText('시작일(UTC)'), '2026-01-01');
    expect(onApply).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: '기간 적용' }));

    expect(onApply).toHaveBeenCalledExactlyOnceWith({
      from: '2026-01-01',
      to: '2026-01-31',
    });
  });

  it('selects one of the options', async () => {
    const onSelect = vi.fn();
    render(
      <SelectFilter
        label="정렬"
        value="a"
        options={[
          { value: 'a', label: '가' },
          { value: 'b', label: '나' },
        ]}
        onSelect={onSelect}
      />,
    );

    await userEvent.selectOptions(
      screen.getByRole('combobox', { name: '정렬' }),
      '나',
    );

    expect(onSelect).toHaveBeenCalledWith('b');
  });
});
