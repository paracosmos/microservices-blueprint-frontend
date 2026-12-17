import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { PeriodFilter, SearchBox, SelectFilter } from './list-controls';

describe('list controls', () => {
  it('searches on submit only, with the text trimmed', async () => {
    const onSearch = vi.fn();
    render(<SearchBox label="검색어" value="" onSearch={onSearch} />);

    await userEvent.type(screen.getByRole('searchbox'), ' cat ');
    expect(onSearch).not.toHaveBeenCalled();
    await userEvent.keyboard('{Enter}');

    expect(onSearch).toHaveBeenCalledExactlyOnceWith('cat');
  });

  it('shows the value again when the address changes', async () => {
    const box = (value: string) => (
      <SearchBox label="검색어" value={value} onSearch={vi.fn()} />
    );
    const { rerender } = render(box('cat'));
    await userEvent.type(screen.getByRole('searchbox'), 's and dogs');

    rerender(box(''));

    expect(screen.getByRole('searchbox')).toHaveValue('');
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
