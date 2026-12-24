import { useTranslations } from 'next-intl';

import type { TextKey } from '@/i18n/text-key';

/** A text by its key, for table cells, which cannot call hooks. */
export const Text = ({ name }: { name: TextKey }) => useTranslations()(name);
