import { REPORT_REASONS, type AdminPost } from '@blueprint/schema';
import { useTranslations } from 'next-intl';

const isKnown = (reason: string) =>
  REPORT_REASONS.find((known) => known === reason);

/** How many open reports give each reason; nothing without open reports. */
export const OpenReports = ({
  reasons,
}: {
  reasons: AdminPost['reportReasons'];
}) => {
  const t = useTranslations();
  if (reasons.length === 0) {
    return null;
  }
  return (
    <section className="flex flex-col gap-2 rounded-lg border px-4 py-3">
      <h2 className="font-heading font-semibold">{t('reports.open')}</h2>
      <ul className="text-sm">
        {reasons.map(({ reason, count }) => {
          const known = isKnown(reason);
          return (
            <li key={reason}>
              {known ? t(`reports.reasons.${known}`) : reason}:{' '}
              {t('reports.count', { count })}
            </li>
          );
        })}
      </ul>
    </section>
  );
};
