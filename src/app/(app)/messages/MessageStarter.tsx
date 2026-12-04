"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { startConversation } from "@/app/actions/messages";

export function MessageStarter({ initialUsername }: { initialUsername: string }) {
  const router = useRouter();
  const [username, setUsername] = useState(initialUsername.replace(/^@/, ""));
  const [error, setError] = useState<string>();

  return (
    <form
      className="mt-4 flex gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        void startConversation(username).then((result) => {
          if ("error" in result && result.error) setError(result.error);
          else if ("id" in result && result.id) router.push(`/messages/${result.id}`);
        });
      }}
    >
      <input className="input" value={username} onChange={(event) => setUsername(event.target.value)} placeholder="@username" aria-label="Username to message" />
      <button className="btn-primary px-4">Message</button>
      {error && <p className="basis-full text-sm font-semibold text-white">{error}</p>}
    </form>
  );
}
