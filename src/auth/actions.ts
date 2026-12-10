"use server";

import { signOut } from "@workos-inc/authkit-nextjs";
import { getAbsoluteUrl } from "@/utils/appUrl";

/** Ends the WorkOS session and returns the user to the home page. */
export async function signOutAction() {
  await signOut({ returnTo: getAbsoluteUrl() });
}
