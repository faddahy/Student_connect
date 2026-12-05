import { KycCapture } from "@/components/social/KycCapture";
import { requireUser } from "@/lib/session";

export const metadata = { title: "Identity camera" };

export default async function KycPage() {
  const session = await requireUser();
  return (
    <main className="px-4">
      <h1 className="mb-4 text-2xl font-extrabold">Identity camera</h1>
      <KycCapture nigerianDefault={session.persona?.nigerian ?? true} />
    </main>
  );
}
