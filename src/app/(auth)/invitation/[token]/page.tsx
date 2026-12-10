import { Button } from "@/shadcn/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/shadcn/ui/card";

// Landing page for the link in an invitation email. Accepting goes through
// a route handler, which sends the person on to the WorkOS sign up page.
export default async function InvitePage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const acceptUrl = `/auth/accept-invitation?token=${encodeURIComponent(token)}`;

  return (
    <Card className="w-[350px] border-none">
      <CardHeader>
        <CardTitle className="text-2xl">You&apos;re invited</CardTitle>
        <CardDescription>
          Create your Mapped account to accept your invitation. If you already
          have an account, you can log in instead from the next page.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Button asChild size="sm" className="w-full">
          {/* A plain link: the accept route must load as a full page */}
          <a href={acceptUrl}>Accept invitation</a>
        </Button>
      </CardContent>
    </Card>
  );
}
