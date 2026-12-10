import { describe, expect, test } from "vitest";
import { getSafeRedirectPath } from "@/utils/redirect";

describe("getSafeRedirectPath", () => {
  test.each(["/maps", "/map/123?view=abc", "/"])("allows %j", (path) => {
    expect(getSafeRedirectPath(path)).toBe(path);
  });

  test.each([
    null,
    undefined,
    "",
    "maps",
    "https://evil.example",
    "//evil.example",
    "/\\evil.example",
  ])("rejects %j", (path) => {
    expect(getSafeRedirectPath(path)).toBeNull();
  });
});
