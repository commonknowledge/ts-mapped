import { UnsecuredJWT } from "jose";
import { v4 as uuidv4 } from "uuid";

/**
 * A stand-in for the WorkOS password check, so tests of routes that take a
 * password don't call WorkOS. Use with:
 *
 *   vi.mock("@/server/services/workos", () => fakeWorkOSModule);
 */
// Passwords the fake rejects, as WorkOS's password policy would
export const FAKE_WEAK_PASSWORD = "12345678";

// Password checks for this email fail as if WorkOS were down
export const FAKE_UNAVAILABLE_EMAIL = "workos-unavailable@example.com";

const accounts = new Map<string, { workosUserId: string; password: string }>();

/** Registers a WorkOS account, returning its WorkOS user ID. */
export function addFakeWorkOSAccount({
  email,
  password,
}: {
  email: string;
  password: string;
}): string {
  const workosUserId = `user_${uuidv4()}`;
  accounts.set(email, { workosUserId, password });
  return workosUserId;
}

const fakeClient = {
  userManagement: {
    authenticateWithPassword: async ({
      email,
      password,
    }: {
      email: string;
      password: string;
    }) => {
      if (email === FAKE_UNAVAILABLE_EMAIL) {
        throw Object.assign(new Error("Service unavailable"), { status: 503 });
      }
      const account = accounts.get(email);
      if (!account || account.password !== password) {
        // The shape WorkOS uses for a wrong password
        throw Object.assign(new Error("Invalid credentials"), {
          status: 400,
          code: "invalid_credentials",
        });
      }
      return {
        user: { id: account.workosUserId },
        accessToken: new UnsecuredJWT({ sid: `session_${uuidv4()}` }).encode(),
      };
    },
    revokeSession: async () => undefined,
    updateUser: async ({
      userId,
      password,
    }: {
      userId: string;
      password?: string;
    }) => {
      if (password === FAKE_WEAK_PASSWORD) {
        throw Object.assign(new Error("Password does not meet strength"), {
          code: "password_strength_error",
        });
      }
      for (const account of accounts.values()) {
        if (account.workosUserId === userId && password) {
          account.password = password;
        }
      }
      return { id: userId };
    },
  },
};

export const fakeWorkOSModule = {
  getWorkOSClient: () => fakeClient,
  getWorkOSClientId: () => "client_test",
};
