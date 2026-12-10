import {
  AuthenticationException,
  GenericServerException,
  OauthException,
  RateLimitExceededException,
} from "@workos-inc/node";
import { describe, expect, test } from "vitest";
import {
  isPasswordStrengthError,
  isWorkOSCredentialError,
} from "@/server/utils/workosErrors";

// Shapes recorded from the WorkOS staging environment
describe("isWorkOSCredentialError", () => {
  test("a wrong password is a credential error", () => {
    const error = new GenericServerException(
      400,
      "Invalid credentials",
      { code: "invalid_credentials", message: "Invalid credentials" },
      "req_1",
    );
    expect(isWorkOSCredentialError(error)).toBe(true);
  });

  test("a user who must sign in another way is a credential error", () => {
    const error = new AuthenticationException(
      400,
      {
        code: "sso_required",
        message: "SSO required",
        error: "sso_required",
        error_description: "SSO required",
        email: "a@b.com",
        connection_ids: [],
      },
      "req_1",
    );
    expect(isWorkOSCredentialError(error)).toBe(true);
  });

  test("a bad API key is not a credential error", () => {
    const error = new OauthException(
      400,
      "req_1",
      "invalid_client",
      "Invalid client secret.",
      {},
    );
    expect(isWorkOSCredentialError(error)).toBe(false);
  });

  test("an outage or rate limit is not a credential error", () => {
    expect(
      isWorkOSCredentialError(
        new GenericServerException(500, "Server error", {}, "req_1"),
      ),
    ).toBe(false);
    expect(
      isWorkOSCredentialError(
        new RateLimitExceededException("Too many requests", "req_1", 10),
      ),
    ).toBe(false);
    expect(isWorkOSCredentialError(new TypeError("fetch failed"))).toBe(false);
  });
});

describe("isPasswordStrengthError", () => {
  test("recognises the password policy error", () => {
    expect(isPasswordStrengthError({ code: "password_strength_error" })).toBe(
      true,
    );
    expect(isPasswordStrengthError({ code: "invalid_credentials" })).toBe(
      false,
    );
    expect(isPasswordStrengthError(null)).toBe(false);
  });
});
