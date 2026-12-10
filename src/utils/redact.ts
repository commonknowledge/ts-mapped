// Keys whose values must never reach logs or error reports
const SECRET_KEY_PATTERN = /password|token|secret/i;
const REDACTED = "[redacted]";

/**
 * Returns a copy of `value` with every property whose name looks secret
 * (passwords, tokens, secrets) replaced, at any depth. For logging request
 * inputs and contexts.
 */
export const redactSecrets = (value: unknown): unknown => {
  if (Array.isArray(value)) {
    return value.map(redactSecrets);
  }
  const isPlainObject =
    value !== null &&
    typeof value === "object" &&
    Object.getPrototypeOf(value) === Object.prototype;
  if (!isPlainObject) {
    return value;
  }
  const redacted: Record<string, unknown> = {};
  for (const [key, entry] of Object.entries(value)) {
    redacted[key] = SECRET_KEY_PATTERN.test(key)
      ? REDACTED
      : redactSecrets(entry);
  }
  return redacted;
};
