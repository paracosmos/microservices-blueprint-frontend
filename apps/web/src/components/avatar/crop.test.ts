import { describe, expect, it } from 'vitest';

import { CENTERED, drag, squareOf } from './crop';

const wide = { width: 400, height: 200 };

describe('the crop of a photo', () => {
  it('starts as the largest square in the middle', () => {
    expect(squareOf(wide, CENTERED)).toEqual({ side: 200, left: 100, top: 0 });
  });

  it('gets smaller with the zoom and never leaves the image', () => {
    const corner = { zoom: 4, x: 1, y: 1 };
    expect(squareOf(wide, corner)).toEqual({ side: 50, left: 350, top: 150 });
  });

  it('follows the pointer and stops at the edge', () => {
    // Half a frame to the right shows what is 100 pixels further left.
    expect(drag(wide, CENTERED, 0.5, 0.5)).toEqual({ zoom: 1, x: 0, y: 0.5 });
    expect(drag(wide, CENTERED, -9, 0).x).toBe(1);
    const zoomed = drag(wide, { zoom: 2, x: 0.5, y: 0.5 }, 0, 0.5);
    expect(squareOf(wide, zoomed)).toEqual({ side: 100, left: 150, top: 0 });
  });
});
