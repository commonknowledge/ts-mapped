import { Link } from "@/components/Link";
import { LOGIN_ERROR_PARAM } from "@/constants";
import { SignInRefusal } from "@/models/SignIn";
import { Button } from "@/shadcn/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/shadcn/ui/card";
import { Separator } from "@/shadcn/ui/separator";
import { getSafeRedirectPath } from "@/utils/redirect";
import RedirectToSignIn from "./RedirectToSignIn";

const WAITLIST_URL =
  "https://us19.list-manage.com/survey?u=7d61a70102ab811e6282bee60&id=089628c6aa&attribution=false";

const ERROR_MESSAGES: Record<string, string> = {
  [SignInRefusal.NoAccount]:
    "There is no Mapped account for this email address. Mapped is invite only at the moment.",
  [SignInRefusal.InvitationInvalid]:
    "This invitation has expired or has already been used. Ask the person who invited you to send a new one.",
  [SignInRefusal.InvitationEmailMismatch]:
    "This invitation was sent to a different email address. Sign up with the address the invitation was sent to.",
};
const DEFAULT_ERROR_MESSAGE = "Something went wrong logging you in.";

// Logging in happens on the WorkOS hosted page. This page only starts it, or
// explains why a sign in was refused.
export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const error = params[LOGIN_ERROR_PARAM];
  const redirectTo =
    typeof params.redirectTo === "string"
      ? getSafeRedirectPath(params.redirectTo)
      : null;
  const signInUrl = redirectTo
    ? `/auth/sign-in?redirectTo=${encodeURIComponent(redirectTo)}`
    : "/auth/sign-in";

  if (!error) {
    return <RedirectToSignIn href={signInUrl} />;
  }

  const message =
    (typeof error === "string" && ERROR_MESSAGES[error]) ||
    DEFAULT_ERROR_MESSAGE;

  return (
    <Card className="w-[350px] border-none">
      <CardHeader>
        <CardTitle className="text-2xl">Login</CardTitle>
        <CardDescription className="text-red-500">{message}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-2">
        <Button asChild size="sm">
          {/* A plain link: the sign in route must load as a full page */}
          <a href={signInUrl}>Try again</a>
        </Button>
        <Separator className="my-4" orientation="horizontal" />
        <p className="text-sm font-medium text-center">
          Don&apos;t have an account?{" "}
          <Link
            href={WAITLIST_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="underline"
          >
            Sign up to the waitlist
          </Link>
        </p>
      </CardContent>
    </Card>
  );
}
