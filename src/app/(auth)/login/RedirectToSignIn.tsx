"use client";

import { useEffect } from "react";

/**
 * Sends the browser to the sign in route with a full page load. A server
 * redirect would break when /login is reached by a client side navigation:
 * the router fetches the redirect target in the background, and cannot
 * follow it on to the WorkOS sign in page on another origin.
 */
export default function RedirectToSignIn({ href }: { href: string }) {
  useEffect(() => {
    window.location.replace(href);
  }, [href]);

  return (
    <p className="text-sm text-muted-foreground">
      Taking you to the login page…{" "}
      <a href={href} className="underline">
        Continue
      </a>
    </p>
  );
}
