import { randomBytes, scryptSync } from "crypto";
import { describe, expect, test } from "vitest";
import { toWorkOSPasswordHash } from "@/server/utils/workosPasswordHash";

// The hashing the app used before WorkOS: scrypt with Node's defaults, a hex
// salt passed to scrypt as a string, and a hex encoded 64 byte key
const legacyHash = (password: string) => {
  const salt = randomBytes(16).toString("hex");
  return `${salt}:${scryptSync(password, salt, 64).toString("hex")}`;
};

// Recomputes the key from a PHC string the way WorkOS should: decode the
// base64 salt to bytes and run scrypt with the encoded parameters
const verifyPhc = (phc: string, password: string) => {
  const [, algorithm, version, params, salt, hash] = phc.split("$");
  expect(algorithm).toBe("scrypt");
  expect(version).toBe("v=1");
  const { n, r, p, kl } = Object.fromEntries(
    params.split(",").map((pair) => {
      const [key, value] = pair.split("=");
      return [key, Number(value)];
    }),
  );
  const key = scryptSync(password, Buffer.from(salt, "base64"), kl, {
    N: n,
    r,
    p,
  });
  return key.toString("base64").replace(/=+$/, "") === hash;
};

describe("toWorkOSPasswordHash", () => {
  test("produces a PHC string that verifies the original password", () => {
    const phc = toWorkOSPasswordHash(legacyHash("correct horse"));
    expect(phc).not.toBeNull();
    if (!phc) return;
    expect(phc).toMatch(/^\$scrypt\$v=1\$n=16384,r=8,p=1,kl=64\$/);
    expect(verifyPhc(phc, "correct horse")).toBe(true);
    expect(verifyPhc(phc, "wrong horse")).toBe(false);
  });

  test("works for passwords containing colons", () => {
    const phc = toWorkOSPasswordHash(legacyHash("a:b:c"));
    expect(phc && verifyPhc(phc, "a:b:c")).toBe(true);
  });

  test("leaves out base64 padding", () => {
    const phc = toWorkOSPasswordHash(legacyHash("password"));
    const [, , , , salt, hash] = phc?.split("$") ?? [];
    expect(salt).not.toContain("=");
    expect(hash).not.toContain("=");
  });

  test.each(["", "nocolon", "salt:nothex", "salt:abcd", ":"])(
    "rejects malformed hash %j",
    (hash) => {
      expect(toWorkOSPasswordHash(hash)).toBeNull();
    },
  );
});
