'use client';

import { useMutation } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import {
  useEffect,
  useId,
  useRef,
  useState,
  type PointerEvent,
  type RefObject,
} from 'react';

import { ApiError } from '@blueprint/app/api-error';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@blueprint/ui/components/alert-dialog';
import { FieldError } from '@blueprint/ui/components/field';

import {
  CENTERED,
  drag,
  MAX_ZOOM,
  PHOTO_SIDE,
  roomOf,
  squareOf,
  type Crop,
} from './crop';
import { encodePhoto } from './encode';

const REFUSED = new Set([400, 413, 415]);
const BUSY = new Set([409, 429, 503]);

/** The message key for a photo that was not saved. */
const failureOf = (error: Error) => {
  const status = error instanceof ApiError ? error.status : 0;
  if (REFUSED.has(status)) {
    return 'refused';
  }
  return BUSY.has(status) ? 'busy' : 'failed';
};

const draw = (canvas: HTMLCanvasElement, image: ImageBitmap, crop: Crop) => {
  const context = canvas.getContext('2d');
  if (!context) {
    return;
  }
  const { side, left, top } = squareOf(image, crop);
  // Transparent parts would turn black in a JPEG.
  context.fillStyle = '#fff';
  context.fillRect(0, 0, PHOTO_SIDE, PHOTO_SIDE);
  context.imageSmoothingQuality = 'high';
  context.drawImage(image, left, top, side, side, 0, 0, PHOTO_SIDE, PHOTO_SIDE);
};

interface PreviewProps {
  ref: RefObject<HTMLCanvasElement | null>;
  image: ImageBitmap;
  crop: Crop;
  disabled: boolean;
  /** Moved by a part of the frame's side: right and down are positive. */
  onDrag: (right: number, down: number) => void;
}

/** What becomes the photo; its own component, as the dialog mounts its content later than itself. */
const Preview = ({ ref, image, crop, disabled, onDrag }: PreviewProps) => {
  const t = useTranslations('profilePhoto');
  // The one pointer that drags, and where it was last.
  const held = useRef<Pick<
    PointerEvent,
    'pointerId' | 'clientX' | 'clientY'
  > | null>(null);
  useEffect(() => {
    if (ref.current) {
      draw(ref.current, image, crop);
    }
  }, [ref, image, crop]);

  const start = ({
    currentTarget,
    pointerId,
    clientX,
    clientY,
  }: PointerEvent<HTMLCanvasElement>) => {
    if (!held.current) {
      currentTarget.setPointerCapture(pointerId);
      held.current = { pointerId, clientX, clientY };
    }
  };
  // Not by movementX, which older phones lack and page zoom scales.
  const follow = ({
    currentTarget,
    pointerId,
    clientX,
    clientY,
  }: PointerEvent<HTMLCanvasElement>) => {
    const last = held.current;
    if (last?.pointerId !== pointerId) {
      return;
    }
    held.current = { pointerId, clientX, clientY };
    const { width } = currentTarget.getBoundingClientRect();
    if (!disabled) {
      onDrag(
        (clientX - last.clientX) / width,
        (clientY - last.clientY) / width,
      );
    }
  };
  const release = ({ pointerId }: PointerEvent<HTMLCanvasElement>) => {
    if (held.current?.pointerId === pointerId) {
      held.current = null;
    }
  };
  return (
    <canvas
      ref={ref}
      width={PHOTO_SIDE}
      height={PHOTO_SIDE}
      aria-label={t('preview')}
      role="img"
      className="block aspect-square w-full cursor-move touch-none"
      onPointerDown={start}
      onPointerMove={follow}
      onPointerUp={release}
      onPointerCancel={release}
      onLostPointerCapture={release}
    />
  );
};

interface SliderProps {
  label: string;
  value: number;
  min?: number;
  max?: number;
  disabled: boolean;
  onChange: (value: number) => void;
}

const Slider = ({
  label,
  value,
  min = 0,
  max = 1,
  disabled,
  onChange,
}: SliderProps) => {
  const id = useId();
  return (
    <div className="grid grid-cols-[5rem_1fr] items-center gap-2 text-sm">
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={0.01}
        value={value}
        disabled={disabled}
        onChange={({ target }) => onChange(Number(target.value))}
        className="w-full accent-primary"
      />
    </div>
  );
};

interface CropDialogProps {
  image: ImageBitmap;
  save: (photo: Blob) => Promise<unknown>;
  onClose: () => void;
}

/** Picks the square of an image that becomes the photo, by dragging it or with the sliders. */
export const CropDialog = ({ image, save, onClose }: CropDialogProps) => {
  const t = useTranslations('profilePhoto');
  const canvas = useRef<HTMLCanvasElement>(null);
  const [crop, setCrop] = useState(CENTERED);
  const saving = useMutation({
    mutationFn: async (picture: HTMLCanvasElement) =>
      save(await encodePhoto(picture)),
    onSuccess: onClose,
  });
  const busy = saving.isPending;
  const room = roomOf(image, crop.zoom);
  const change = (part: Partial<Crop>) => setCrop({ ...crop, ...part });
  return (
    <AlertDialog open onOpenChange={(open) => !open && !busy && onClose()}>
      <AlertDialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto">
        <AlertDialogHeader>
          <AlertDialogTitle>{t('cropTitle')}</AlertDialogTitle>
          <AlertDialogDescription>
            {t('cropDescription')}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <div className="relative mx-auto w-full max-w-64 overflow-hidden rounded-lg">
          <Preview
            ref={canvas}
            image={image}
            crop={crop}
            disabled={busy}
            onDrag={(right, down) =>
              setCrop((now) => drag(image, now, right, down))
            }
          />
          <div className="pointer-events-none absolute inset-0 rounded-full shadow-[0_0_0_999px_rgb(0_0_0/0.5)]" />
        </div>
        <div className="flex flex-col gap-2">
          <Slider
            label={t('zoom')}
            min={1}
            max={MAX_ZOOM}
            value={crop.zoom}
            disabled={busy}
            onChange={(zoom) => change({ zoom })}
          />
          <Slider
            label={t('horizontal')}
            value={crop.x}
            disabled={busy || room.x === 0}
            onChange={(x) => change({ x })}
          />
          <Slider
            label={t('vertical')}
            value={crop.y}
            disabled={busy || room.y === 0}
            onChange={(y) => change({ y })}
          />
        </div>
        {saving.isError ? (
          <FieldError>{t(failureOf(saving.error))}</FieldError>
        ) : null}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={busy}>{t('cancel')}</AlertDialogCancel>
          <AlertDialogAction
            loading={busy}
            onClick={() => canvas.current && saving.mutateAsync(canvas.current)}
          >
            {t('save')}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};
