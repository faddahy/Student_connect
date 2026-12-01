import { notFound } from "next/navigation";
import { AnonymousBoard } from "@/components/social/AnonymousBoard";
import { personByUsername } from "@/lib/demo/data";
import { requireUser } from "@/lib/session";

export const metadata = { title: "Confession inbox" };

export default async function InboxPage({ params }: { params: Promise<{ username: string }> }) {
  const { username } = await params;
  const owner = personByUsername(username);
  if (!owner) notFound();
  const session = await requireUser();
  const viewer = session.persona ?? personByUsername("ada")!;
  return <AnonymousBoard viewer={viewer} notes={[]} inbox={username} />;
}
