import { LegalShell } from "@/components/LegalShell";
import { CONTACT_EMAIL } from "@/lib/config";

export const metadata = { title: "Customer Care" };

export default function CustomerCare() {
  return (
    <LegalShell title="Customer Care">
      <p>Customer care reads two things: the complaint you send from your profile, and email sent to the address below.</p>
      {CONTACT_EMAIL ? (
        <p>Email <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.</p>
      ) : (
        <p>The contact inbox is not set on this deploy yet. Use Report a Complaint in the menu. It still reaches Admin.</p>
      )}
      <p>For a person, post, or comment, use the report button on that content. Those reports are separate from a general complaint and show in Admin.</p>
    </LegalShell>
  );
}
