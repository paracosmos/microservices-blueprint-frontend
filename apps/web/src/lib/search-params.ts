export type SearchParams = Promise<
  Record<string, string | string[] | undefined>
>;

/** The first value of a query parameter that may be repeated. */
export const firstParam = (value: string | string[] | undefined) =>
  Array.isArray(value) ? value[0] : value;
