import Link from "next/link";

export function AgeBlocked({ room = "This room" }: { room?: string }) {
  return (
    <main className="px-4" data-testid="age-blocked">
      <h1 className="text-2xl font-extrabold">Adults only</h1>
      <p className="mt-2 text-sm leading-relaxed text-ink/70">
        {room} is limited to members who are 18 or older. Your date of birth stays on your profile, and the rest of Luckey stays open.
      </p>
      <Link href="/feed" className="btn-primary mt-5">Back to the feed</Link>
    </main>
  );
}
