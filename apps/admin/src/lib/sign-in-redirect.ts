/** Leaves for the sign-in page, which returns here. A full load, so no data of the old session stays. */
export const goToSignIn = () => {
  const { pathname, search } = window.location;
  const next = encodeURIComponent(`${pathname}${search}`);
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- a full load is the point
  window.location.assign(`/signin?next=${next}`);
};
