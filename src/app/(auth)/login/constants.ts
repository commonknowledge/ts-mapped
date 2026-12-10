import { SignInRefusal } from "@/models/SignIn";

export const WAITLIST_URL =
  "https://us19.list-manage.com/survey?u=7d61a70102ab811e6282bee60&id=089628c6aa&attribution=false";

export const ERROR_MESSAGES: Record<string, string> = {
  [SignInRefusal.NoAccount]:
    "There is no Mapped account for this email address. Mapped is invite only at the moment.",
  [SignInRefusal.InvitationInvalid]:
    "This invitation has expired or has already been used. Ask the person who invited you to send a new one.",
  [SignInRefusal.InvitationEmailMismatch]:
    "This invitation was sent to a different email address. Sign up with the address the invitation was sent to.",
};
export const DEFAULT_ERROR_MESSAGE = "Something went wrong logging you in.";
