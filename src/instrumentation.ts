import * as Sentry from "@sentry/nextjs";
import { getBooleanEnvVar } from "./env";

export async function register() {
  // Sentry
  if (process.env.NEXT_RUNTIME === "nodejs") {
    await import("../sentry.server.config");
  }

  if (process.env.NEXT_RUNTIME === "edge") {
    await import("../sentry.edge.config");
  }

  // Internal service setup
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { default: logger } = await import("@/server/services/logger");
    if (!process.env.JWT_SECRET) {
      logger.error("Failed to start: missing JWT_SECRET environment variable");
      process.exit(1);
    }
    const missingWorkOSVars = [
      "WORKOS_API_KEY",
      "WORKOS_CLIENT_ID",
      "WORKOS_COOKIE_PASSWORD",
      "NEXT_PUBLIC_WORKOS_REDIRECT_URI",
    ].filter((name) => !process.env[name]);
    if (missingWorkOSVars.length) {
      logger.error(
        `Failed to start: missing ${missingWorkOSVars.join(", ")} environment variable(s)`,
      );
      process.exit(1);
    }

    if (!getBooleanEnvVar("SKIP_WORKER")) {
      const { runWorker } = await import("./server/services/worker");
      await runWorker();
    }

    if (process.env.NODE_ENV !== "production") {
      try {
        const { startPublicTunnel } = await import("./server/services/urls");
        await startPublicTunnel();
      } catch (error) {
        logger.error("Failed to start public tunnel", { error });
      }
    }

    const { schedule } = await import("@/server/services/queue");
    // Run refreshWebhooks at 3:00am every day (see https://timgit.github.io/pg-boss/#/./api/scheduling)
    await schedule("0 3 * * *", "refreshWebhooks", {});
    // Re-import all Zetkin data sources at 4:00am every day
    await schedule("0 4 * * *", "importZetkinDataSources", {});
    // Re-import all Action Network event data sources at 5:00am every day
    // (events have no webhook, so they need a scheduled refresh)
    await schedule("0 5 * * *", "importActionNetworkEventDataSources", {});

    logger.info("Started");
  }
}

export const onRequestError = Sentry.captureRequestError;
