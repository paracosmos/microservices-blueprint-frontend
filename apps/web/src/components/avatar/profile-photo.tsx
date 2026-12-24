'use client';

import { changePhoto, deletePhoto, fetchMe, ME_KEY } from '@blueprint/app/api';
import type { User } from '@blueprint/schema';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@blueprint/ui/components/alert-dialog';
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from '@blueprint/ui/components/avatar';
import { Button } from '@blueprint/ui/components/button';
import { FieldError } from '@blueprint/ui/components/field';

import { CropDialog } from './crop-dialog';

/** Images every browser opens; iOS turns its own format into one of them. */
const ACCEPTED = 'image/jpeg,image/png,image/webp';
const MAX_FILE_BYTES = 20 * 1024 * 1024;

const RemovePhoto = ({ remove }: { remove: () => Promise<unknown> }) => {
  const t = useTranslations('profilePhoto');
  const [open, setOpen] = useState(false);
  const removing = useMutation({
    mutationFn: remove,
    onSuccess: () => setOpen(false),
  });
  const move = (next: boolean) => {
    if (!removing.isPending) {
      removing.reset();
      setOpen(next);
    }
  };
  return (
    <AlertDialog open={open} onOpenChange={move}>
      <AlertDialogTrigger render={<Button variant="ghost" size="sm" />}>
        {t('remove')}
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t('removeTitle')}</AlertDialogTitle>
          <AlertDialogDescription>
            {t('removeDescription')}
          </AlertDialogDescription>
        </AlertDialogHeader>
        {removing.isError ? <FieldError>{t('removeFailed')}</FieldError> : null}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={removing.isPending}>
            {t('cancel')}
          </AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            loading={removing.isPending}
            onClick={() => removing.mutateAsync()}
          >
            {t('remove')}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};

/** Decodes the picked file; only the last pick counts, and every bitmap is closed after use. */
const usePickedImage = () => {
  const picks = useRef(0);
  const current = useRef<ImageBitmap>(undefined);
  const [image, setImage] = useState<ImageBitmap>();
  const [unreadable, setUnreadable] = useState(false);

  const show = (next?: ImageBitmap) => {
    current.current?.close();
    current.current = next;
    setImage(next);
  };
  const open = async (file: File) => {
    picks.current += 1;
    const pick = picks.current;
    setUnreadable(false);
    const decoded =
      file.size > MAX_FILE_BYTES
        ? undefined
        : await createImageBitmap(file, {
            imageOrientation: 'from-image',
          }).catch(() => undefined);
    if (pick !== picks.current) {
      decoded?.close();
      return;
    }
    setUnreadable(!decoded);
    show(decoded);
  };
  useEffect(
    () => () => {
      picks.current += 1;
      current.current?.close();
      current.current = undefined;
    },
    [],
  );
  return { image, unreadable, open, close: () => show() };
};

/** The member's photo and the ways to change it; hidden with a backend that keeps none. */
export const ProfilePhoto = () => {
  const t = useTranslations('profilePhoto');
  const queryClient = useQueryClient();
  const picker = useRef<HTMLInputElement>(null);
  const { image, unreadable, open, close } = usePickedImage();
  const me = useQuery({ queryKey: ME_KEY, queryFn: fetchMe });
  if (me.data?.avatar === undefined) {
    return null;
  }
  const { avatar, nickname } = me.data;

  const show = async (next: User['avatar']) => {
    // A read under way would put the old photo back.
    await queryClient.cancelQueries({ queryKey: ME_KEY });
    queryClient.setQueryData<User>(
      ME_KEY,
      (user) => user && { ...user, avatar: next },
    );
  };
  return (
    <div className="flex items-center gap-4">
      <Avatar className="size-20">
        {avatar ? (
          <AvatarImage
            src={avatar.url}
            alt={t('photo')}
            referrerPolicy="no-referrer"
          />
        ) : null}
        <AvatarFallback className="text-2xl" aria-hidden>
          {[...nickname][0]?.toUpperCase()}
        </AvatarFallback>
      </Avatar>
      <div className="flex min-w-0 flex-col gap-1">
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => picker.current?.click()}
          >
            {t('change')}
          </Button>
          <input
            ref={picker}
            type="file"
            accept={ACCEPTED}
            hidden
            aria-label={t('change')}
            onChange={({ target }) => {
              const file = target.files?.[0];
              // The same file can be picked again.
              target.value = '';
              return file && open(file);
            }}
          />
          {avatar?.source === 'upload' ? (
            <RemovePhoto
              remove={async () => {
                await deletePhoto();
                await show(null);
                // A linked provider's photo may show again.
                await queryClient.invalidateQueries({ queryKey: ME_KEY });
              }}
            />
          ) : null}
        </div>
        {unreadable ? <FieldError>{t('unreadable')}</FieldError> : null}
      </div>
      {image ? (
        <CropDialog
          image={image}
          save={async (photo) => show(await changePhoto(photo))}
          onClose={close}
        />
      ) : null}
    </div>
  );
};
