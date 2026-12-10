/** Why the callback route refused a WorkOS sign in, shown on the login page */
export enum SignInRefusal {
  NoAccount = "no-account",
  InvitationInvalid = "invitation-invalid",
  InvitationEmailMismatch = "invitation-email-mismatch",
}
