import { LegalShell } from "@/components/LegalShell";
import { APP_NAME, CONTACT_EMAIL } from "@/lib/config";

export const metadata = { title: "Partnership" };

export default function Partnership() {
  return (
    <LegalShell title="Partnership">
      <p>{APP_NAME} works with people and organisations that fit a text-first social app: campus groups, creators, and sponsors in the Fundraiser Zone.</p>
      <p>There is no list of made-up deals on this page. Write with who you are and what you want to do with {APP_NAME}. The founder reads it.</p>
      {CONTACT_EMAIL ? (
        <p>Email <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.</p>
      ) : (
        <p>Use Customer Care or Report a Complaint until a public contact address is set. Say that the message is about a partnership.</p>
      )}
    </LegalShell>
  );
}
