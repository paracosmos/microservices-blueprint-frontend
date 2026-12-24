export const NONE = '-';

const KIB = 1024;
const UNITS = ['B', 'KB', 'MB'];

export const formatSize = (bytes: number | null | undefined) => {
  if (bytes === null || bytes === undefined) {
    return NONE;
  }
  const power = Math.min(
    UNITS.length - 1,
    bytes < KIB ? 0 : Math.floor(Math.log(bytes) / Math.log(KIB)),
  );
  return `${Number((bytes / KIB ** power).toFixed(1))} ${UNITS[power]}`;
};
