import { v4 as uuidv4 } from "uuid";
import { afterAll, describe, expect, test, vi } from "vitest";
import { PASSWORD_REQUIREMENTS_NOT_MET } from "@/constants";
import { UserRole } from "@/models/User";
import {
  deleteUser,
  findUserById,
  updateUserRole,
  upsertUser,
} from "@/server/repositories/User";
import { userRouter } from "@/server/trpc/routers/user";
import {
  FAKE_WEAK_PASSWORD,
  addFakeWorkOSAccount,
} from "../../../../helpers/fakeWorkOS";

// Hoisted above the imports, so the helper must be imported inside
vi.mock(
  "@/server/services/workos",
  async () => (await import("../../../../helpers/fakeWorkOS")).fakeWorkOSModule,
);

const userIds: string[] = [];

async function createTestUser(role?: UserRole | null) {
  const user = await upsertUser({
    email: `test-${uuidv4()}@example.com`,
    name: "Test User",
    avatarUrl: null,
  });
  userIds.push(user.id);
  if (role) {
    await updateUserRole(user.id, role);
    const updated = await findUserById(user.id);
    if (!updated) throw new Error("User not found after role update");
    return updated;
  }
  return user;
}

function makeCaller(user: Awaited<ReturnType<typeof createTestUser>> | null) {
  return userRouter.createCaller({ user, ip: "127.0.0.1" });
}

describe("user.updateRole", () => {
  test("superadmin can set a user's role to Advocate", async () => {
    const superadmin = await createTestUser(UserRole.Superadmin);
    const target = await createTestUser();
    const caller = makeCaller(superadmin);

    await caller.updateRole({ userId: target.id, role: UserRole.Advocate });

    const users = await caller.list();
    const updated = users.find((u) => u.id === target.id);
    expect(updated?.role).toBe(UserRole.Advocate);
  });

  test("superadmin can set a user's role to Superadmin", async () => {
    const superadmin = await createTestUser(UserRole.Superadmin);
    const target = await createTestUser();
    const caller = makeCaller(superadmin);

    await caller.updateRole({ userId: target.id, role: UserRole.Superadmin });

    const users = await caller.list();
    const updated = users.find((u) => u.id === target.id);
    expect(updated?.role).toBe(UserRole.Superadmin);
  });

  test("superadmin can clear a user's role to null", async () => {
    const superadmin = await createTestUser(UserRole.Superadmin);
    const target = await createTestUser(UserRole.Advocate);
    const caller = makeCaller(superadmin);

    await caller.updateRole({ userId: target.id, role: null });

    const users = await caller.list();
    const updated = users.find((u) => u.id === target.id);
    expect(updated?.role).toBeNull();
  });

  test("advocate cannot update roles", async () => {
    const advocate = await createTestUser(UserRole.Advocate);
    const target = await createTestUser();
    const caller = makeCaller(advocate);

    await expect(
      caller.updateRole({ userId: target.id, role: UserRole.Advocate }),
    ).rejects.toMatchObject({ code: "UNAUTHORIZED" });
  });

  test("regular user cannot update roles", async () => {
    const regular = await createTestUser();
    const target = await createTestUser();
    const caller = makeCaller(regular);

    await expect(
      caller.updateRole({ userId: target.id, role: UserRole.Advocate }),
    ).rejects.toMatchObject({ code: "UNAUTHORIZED" });
  });

  test("unauthenticated user cannot update roles", async () => {
    const target = await createTestUser();
    const caller = makeCaller(null);

    await expect(
      caller.updateRole({ userId: target.id, role: UserRole.Advocate }),
    ).rejects.toMatchObject({ code: "UNAUTHORIZED" });
  });
});

describe("user.list", () => {
  test("superadmin can list users", async () => {
    const superadmin = await createTestUser(UserRole.Superadmin);
    const caller = makeCaller(superadmin);

    const users = await caller.list();
    expect(Array.isArray(users)).toBe(true);
  });

  test("advocate cannot list users", async () => {
    const advocate = await createTestUser(UserRole.Advocate);
    const caller = makeCaller(advocate);

    await expect(caller.list()).rejects.toMatchObject({
      code: "UNAUTHORIZED",
    });
  });

  test("regular user cannot list users", async () => {
    const regular = await createTestUser();
    const caller = makeCaller(regular);

    await expect(caller.list()).rejects.toMatchObject({
      code: "UNAUTHORIZED",
    });
  });
});

describe("user.updatePassword", () => {
  const createUserWithPassword = async (password: string) => {
    const email = `test-${uuidv4()}@example.com`;
    const workosUserId = addFakeWorkOSAccount({ email, password });
    const user = await upsertUser({ email, name: "Test User", workosUserId });
    userIds.push(user.id);
    return user;
  };

  test("accepts a current password shorter than the rules allow", async () => {
    const user = await createUserWithPassword("1234");
    const caller = makeCaller(user);

    await caller.updatePassword({
      currentPassword: "1234",
      newPassword: "a-much-longer-password",
      newPasswordValidation: "a-much-longer-password",
    });

    // The new password now works, and the old one does not
    await expect(
      caller.updatePassword({
        currentPassword: "1234",
        newPassword: "another-long-password",
        newPasswordValidation: "another-long-password",
      }),
    ).rejects.toThrow("Invalid credentials.");
    await caller.updatePassword({
      currentPassword: "a-much-longer-password",
      newPassword: "another-long-password",
      newPasswordValidation: "another-long-password",
    });
  });

  test("rejects a wrong current password", async () => {
    const user = await createUserWithPassword("correct-password");
    const caller = makeCaller(user);

    await expect(
      caller.updatePassword({
        currentPassword: "wrong-password",
        newPassword: "a-much-longer-password",
        newPasswordValidation: "a-much-longer-password",
      }),
    ).rejects.toThrow("Invalid credentials.");
  });

  test("explains a new password WorkOS rejects", async () => {
    const user = await createUserWithPassword("correct-password");
    const caller = makeCaller(user);

    await expect(
      caller.updatePassword({
        currentPassword: "correct-password",
        newPassword: FAKE_WEAK_PASSWORD,
        newPasswordValidation: FAKE_WEAK_PASSWORD,
      }),
    ).rejects.toMatchObject({
      code: "BAD_REQUEST",
      message: PASSWORD_REQUIREMENTS_NOT_MET,
    });
  });

  test("still enforces the rules on the new password", async () => {
    const user = await createUserWithPassword("correct-password");
    const caller = makeCaller(user);

    await expect(
      caller.updatePassword({
        currentPassword: "correct-password",
        newPassword: "short",
        newPasswordValidation: "short",
      }),
    ).rejects.toThrow();
  });
});

afterAll(async () => {
  for (const id of userIds) {
    try {
      await deleteUser(id);
    } catch {
      // already deleted
    }
  }
});
