import { setTimeout as sleep } from "timers/promises";
import {
  LOGIN_CHANGE_NOTICE_SEND_INTERVAL_MS,
  LOGIN_CHANGE_NOTICE_SUBJECT,
} from "@/constants";
import LoginChangeNotice from "@/server/emails/LoginChangeNotice";
import { listUsers } from "@/server/repositories/User";
import logger from "@/server/services/logger";
import { sendEmail } from "@/server/services/mailer";

/**
 * Emails every user about the move to WorkOS and the privacy policy changes
 * that come with it. Running it again emails everyone again, so to resend to
 * someone whose email failed, use --email.
 */
export default async function sendLoginChangeNotice({
  dryRun,
  email,
}: {
  dryRun: boolean;
  email?: string;
}) {
  const users = (await listUsers()).filter(
    (user) => !email || user.email === email.toLowerCase().trim(),
  );
  logger.info(
    `${users.length} user(s) to email${dryRun ? " (dry run, nothing will be sent)" : ""}`,
  );
  if (dryRun) {
    for (const user of users) {
      logger.info(`Would email ${user.email}`);
    }
    return;
  }

  const failed: string[] = [];
  for (const user of users) {
    const sent = await sendEmail(
      user.email,
      LOGIN_CHANGE_NOTICE_SUBJECT,
      LoginChangeNotice({ name: user.name }),
    );
    if (!sent) {
      failed.push(user.email);
    }
    // Stay well under the SMTP provider's sending rate limit
    await sleep(LOGIN_CHANGE_NOTICE_SEND_INTERVAL_MS);
  }

  logger.info(
    `Emailed ${users.length - failed.length} of ${users.length} user(s)`,
  );
  if (failed.length) {
    logger.error(
      `Could not email ${failed.length} user(s), resend with --email: ${failed.join(", ")}`,
    );
  }
}
