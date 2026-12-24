/** Longest side of a stored photo, which is square. */
export const PHOTO_SIDE = 512;

export const MAX_ZOOM = 4;

/** What of an image the photo shows: `x` and `y` run from 0 to 1 over the room there is to move. */
export interface Crop {
  zoom: number;
  x: number;
  y: number;
}

export const CENTERED: Crop = { zoom: 1, x: 0.5, y: 0.5 };

export interface Size {
  width: number;
  height: number;
}

const between01 = (value: number) => Math.min(1, Math.max(0, value));

/** How far the crop can move in each direction, and its side, in pixels of the image. */
export const roomOf = ({ width, height }: Size, zoom: number) => {
  const side = Math.min(width, height) / zoom;
  return { side, x: width - side, y: height - side };
};

/** The square of the image that the crop shows. */
export const squareOf = (image: Size, { zoom, x, y }: Crop) => {
  const room = roomOf(image, zoom);
  return { side: room.side, left: x * room.x, top: y * room.y };
};

const moved = (position: number, pixels: number, room: number) =>
  room > 0 ? between01(position - pixels / room) : position;

/** The crop after the image was dragged by a part of the frame's side: right and down are positive. */
export const drag = (
  image: Size,
  crop: Crop,
  right: number,
  down: number,
): Crop => {
  const room = roomOf(image, crop.zoom);
  return {
    ...crop,
    x: moved(crop.x, right * room.side, room.x),
    y: moved(crop.y, down * room.side, room.y),
  };
};
