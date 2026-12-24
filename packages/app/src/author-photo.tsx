import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from '@blueprint/ui/components/avatar';

interface AuthorPhotoProps {
  /** The name shown beside the photo; its first letter stands in for a missing one. */
  name: string;
  url?: string | null;
}

/** The author's photo, for sighted readers only: the name follows as text. */
export const AuthorPhoto = ({ name, url }: AuthorPhotoProps) => (
  <Avatar aria-hidden>
    {url ? <AvatarImage src={url} alt="" referrerPolicy="no-referrer" /> : null}
    <AvatarFallback>{[...name][0]?.toUpperCase()}</AvatarFallback>
  </Avatar>
);
