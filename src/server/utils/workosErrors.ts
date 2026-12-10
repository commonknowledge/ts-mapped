import { AuthenticationException } from "@workos-inc/node";

const getErrorStatus = (error: unknown): unknown =>
  error !== null && typeof error === "object" && "status" in error
    ? error.status
    : undefined;

const getErrorCode = (error: unknown): unknown =>
  error !== null && typeof error === "object" && "code" in error
    ? error.code
    : undefined;

/**
 * Whether WorkOS refused a password check because of the credentials, as
 * opposed to a fault such as a bad API key, a rate limit or an outage.
 *
 * A wrong password comes back as a GenericServerException with status 400
 * and code `invalid_credentials`. Users who must sign in another way (SSO,
 * email verification, MFA) get an AuthenticationException.
 */
export const isWorkOSCredentialError = (error: unknown): boolean => {
  if (error instanceof AuthenticationException) {
    return true;
  }
  return (
    getErrorStatus(error) === 400 &&
    getErrorCode(error) === "invalid_credentials"
  );
};

/** Whether WorkOS rejected a new password for breaking its password policy. */
export const isPasswordStrengthError = (error: unknown): boolean =>
  getErrorCode(error) === "password_strength_error";
