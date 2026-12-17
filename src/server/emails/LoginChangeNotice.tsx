import {
  Button,
  Container,
  Hr,
  Img,
  Link,
  Preview,
  Section,
  Text,
} from "@react-email/components";
import * as React from "react";
import { PRIVACY_POLICY_EFFECTIVE_DATE } from "@/constants";
import { getAbsoluteUrl } from "@/utils/appUrl";
import { EmailLayout } from "./Layout";

const textClassName = "text-[14px] text-black font-sans leading-[24px]";

/**
 * Tells users that signing in is moving to WorkOS, and what that changes in
 * the privacy policy.
 */
export default function LoginChangeNotice({ name }: { name: string }) {
  const baseUrl = getAbsoluteUrl();
  const privacyUrl = getAbsoluteUrl("/privacy");

  return (
    <EmailLayout>
      <Preview>
        Your login is not changing, but the login page will look a little
        different
      </Preview>
      <Container className="mx-auto my-[40px] max-w-[465px] rounded border border-[#eaeaea] border-solid p-[20px]">
        <Section className="mt-[32px]">
          <Img
            alt="Mapped logo"
            src={`${baseUrl}logo.png`}
            width="40"
            height="40"
            className="mx-auto my-0"
          />
        </Section>

        <Text className={textClassName}>{name ? `Hi ${name},` : "Hello,"}</Text>

        <Text className={textClassName}>
          On Monday {PRIVACY_POLICY_EFFECTIVE_DATE}, we&apos;re moving logging
          in to Mapped to WorkOS, a company that specialises in secure sign in.
          This will let us add features such as two-factor authentication in
          future.
        </Text>

        <Text className={`${textClassName} font-semibold`}>
          Your login is not changing
        </Text>
        <Text className={textClassName}>
          Log in with the same email address and password you use now. You
          don&apos;t need to do anything.
        </Text>

        <Text className={`${textClassName} font-semibold`}>
          The login page will look a little different
        </Text>
        <Text className={textClassName}>
          When you log in, you&apos;ll enter your email address and password on
          a page provided by WorkOS. Resetting your password works the same way,
          from a link on that page.
        </Text>

        <Text className={`${textClassName} font-semibold`}>
          Changes to our privacy policy
        </Text>
        <Text className={textClassName}>
          From {PRIVACY_POLICY_EFFECTIVE_DATE}, our privacy policy says that:
        </Text>
        <ul className="pl-[20px] my-0">
          <li className={textClassName}>
            WorkOS, Inc., based in the United States, handles logging in to
            Mapped;
          </li>
          <li className={textClassName}>
            WorkOS stores your name, email address and password, and keeps a
            record of when you log in, including your IP address and browser;
          </li>
          <li className={textClassName}>
            your password is stored as a secure hash, never as plain text, and
            Common Knowledge cannot see it;
          </li>
          <li className={textClassName}>
            WorkOS sends the emails for verifying your email address and
            resetting your password;
          </li>
          <li className={textClassName}>
            when you delete your Mapped account, we delete your WorkOS account
            too.
          </li>
        </ul>

        <Section className="mt-[32px] mb-[32px] text-center">
          <Button
            className="rounded bg-brandBlue px-5 py-3 font-sans text-center font-semibold text-[12px] text-white no-underline"
            href={privacyUrl}
          >
            Read the privacy policy
          </Button>
        </Section>

        <Hr className="mx-0 my-[26px] w-full border border-[#eaeaea] border-solid" />
        <Text className="text-[#666666] text-[12px] font-sans leading-[24px]">
          You&apos;re receiving this email because you have a Mapped account. If
          you have any questions, contact us at{" "}
          <Link href="mailto:data@commonknowledge.coop">
            data@commonknowledge.coop
          </Link>
          .
        </Text>
      </Container>
    </EmailLayout>
  );
}
