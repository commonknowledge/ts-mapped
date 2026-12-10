import { WorkOS } from "@workos-inc/node";

let client: WorkOS | null = null;

/**
 * The WorkOS management API client. The AuthKit library has its own client
 * for sessions, but importing it pulls in Next.js request APIs, so code that
 * also runs outside a request (CLI commands, jobs, tests) uses this one.
 */
export function getWorkOSClient(): WorkOS {
  if (!client) {
    client = new WorkOS(process.env.WORKOS_API_KEY, {
      clientId: process.env.WORKOS_CLIENT_ID,
    });
  }
  return client;
}

export function getWorkOSClientId(): string {
  const clientId = process.env.WORKOS_CLIENT_ID;
  if (!clientId) {
    throw new Error("Missing WORKOS_CLIENT_ID environment variable");
  }
  return clientId;
}
