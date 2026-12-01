import { AnonymousBoard } from "@/components/social/AnonymousBoard";
import { requireUser } from "@/lib/session";
import { personByUsername } from "@/lib/demo/data";

export const metadata = { title: "Anonymous" };

export default async function AnonymousPage() {
  const session = await requireUser();
  const viewer = session.persona ?? personByUsername("ada")!;
  const inbox = viewer.username;
  return <AnonymousBoard viewer={viewer} notes={[]} inbox={inbox} />;
}
