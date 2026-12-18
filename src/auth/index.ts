import { withAuth } from "@workos-inc/authkit-nextjs";
import { cache } from "react";
import { findUserByWorkosUserId } from "@/server/repositories/User";
import type { ServerSession } from "@/authTypes";

export const getServerSession = cache(async (): Promise<ServerSession> => {
  const defaultSession = { currentUser: null };
  const { user: workosUser } = await withAuth();
  if (!workosUser) {
    return defaultSession;
  }
  // The callback route links every signed in WorkOS user to a Mapped user,
  // so a missing user means it has since been deleted
  const user = await findUserByWorkosUserId(workosUser.id);
  if (!user) {
    return defaultSession;
  }
  return {
    currentUser: {
      id: user.id,
      email: user.email,
      name: user.name,
      avatarUrl: user.avatarUrl,
      role: user.role,
      trialEndsAt: user.trialEndsAt,
    },
  };
});
