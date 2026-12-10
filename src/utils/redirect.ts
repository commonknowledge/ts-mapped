/**
 * Returns `path` if it is a path on this site, so it is safe to redirect to
 * after sign in. Rejects absolute and protocol relative URLs (`//host`,
 * `/\host`), which would make an open redirect.
 */
export const getSafeRedirectPath = (
  path: string | null | undefined,
): string | null => {
  if (!path || !path.startsWith("/")) {
    return null;
  }
  const secondChar = path.charAt(1);
  if (secondChar === "/" || secondChar === "\\") {
    return null;
  }
  return path;
};
