import { act, render } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';

import { AuthorPhoto } from './author-photo';

const loads: (() => void)[] = [];
const fails: (() => void)[] = [];

// jsdom loads no images; the test decides how each load ends.
class FakeImage {
  referrerPolicy = '';
  src = '';
  set onload(handler: () => void) {
    loads.push(handler);
  }
  set onerror(handler: () => void) {
    fails.push(handler);
  }
}

afterEach(() => {
  vi.unstubAllGlobals();
  loads.length = 0;
  fails.length = 0;
});

it('shows the first letter of the name without a photo', () => {
  const { container } = render(<AuthorPhoto name="kim" url={null} />);
  expect(container).toHaveTextContent(/^K$/);
  expect(container.firstChild).toHaveAttribute('aria-hidden', 'true');
  expect(container.querySelector('img')).toBeNull();
});

it('shows the photo once it loads, without telling its host the page', () => {
  vi.stubGlobal('Image', FakeImage);
  const { container } = render(
    <AuthorPhoto name="kim" url="https://photos.test/1" />,
  );
  expect(container).toHaveTextContent(/^K$/);
  act(() => loads.forEach((load) => load()));
  const photo = container.querySelector('img');
  expect(photo).toHaveAttribute('src', 'https://photos.test/1');
  expect(photo).toHaveAttribute('referrerpolicy', 'no-referrer');
  expect(photo).toHaveAttribute('alt', '');
});

it('keeps the letter when the photo cannot be loaded', () => {
  vi.stubGlobal('Image', FakeImage);
  const { container } = render(
    <AuthorPhoto name="kim" url="https://photos.test/1" />,
  );
  act(() => fails.forEach((fail) => fail()));
  expect(container).toHaveTextContent(/^K$/);
  expect(container.querySelector('img')).toBeNull();
});
