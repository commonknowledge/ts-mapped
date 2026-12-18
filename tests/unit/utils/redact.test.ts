import { describe, expect, test } from "vitest";
import { redactSecrets } from "@/utils/redact";

describe("redactSecrets", () => {
  test("redacts secret looking keys at any depth", () => {
    const createdAt = new Date();
    expect(
      redactSecrets({
        currentPassword: "1234",
        newPassword: "12345678",
        token: "abc",
        user: { email: "a@b.com", passwordHash: "hash", createdAt },
        items: [{ apiSecret: "s", name: "x" }],
      }),
    ).toEqual({
      currentPassword: "[redacted]",
      newPassword: "[redacted]",
      token: "[redacted]",
      user: { email: "a@b.com", passwordHash: "[redacted]", createdAt },
      items: [{ apiSecret: "[redacted]", name: "x" }],
    });
  });

  test("leaves other values alone", () => {
    expect(redactSecrets("password")).toBe("password");
    expect(redactSecrets(null)).toBeNull();
    expect(redactSecrets(undefined)).toBeUndefined();
  });

  test("does not change the original", () => {
    const input = { password: "1234" };
    redactSecrets(input);
    expect(input.password).toBe("1234");
  });
});
