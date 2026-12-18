/** Request header a signed-in browser sends on board reads so the CDN keys members apart from visitors. */
export const VIEWER_HEADER = 'x-blueprint-viewer';

/** Request options that mark a board read as a member's; none for a visitor. */
export const viewerInit = (signedIn: boolean): RequestInit | undefined =>
  signedIn ? { headers: { [VIEWER_HEADER]: 'member' } } : undefined;
