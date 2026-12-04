"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { sendConversationMessage } from "@/app/actions/messages";

export function Thread({
  conversationId,
  selfId,
  blueTick,
  messages,
}: {
  conversationId: string;
  selfId: string;
  blueTick: boolean;
  messages: Array<{ id: string; sender: string; body: string }>;
}) {
  const router = useRouter();
  const [body, setBody] = useState("");
  const [error, setError] = useState<string>();

  return (
    <main className="flex min-h-[70dvh] flex-col px-4">
      <Link href="/messages" className="text-sm font-bold text-white">Messages</Link>
      <h1 className="mt-2 text-2xl font-extrabold">Direct message</h1>
      <div className="mt-4 flex-1 space-y-2">
        {messages.length === 0 && <p className="text-sm text-white/80">No messages yet.</p>}
        {messages.map((message) => (
          <p key={message.id} className={`max-w-[80%] rounded-2xl px-3 py-2 text-sm font-semibold ${message.sender === selfId ? "ml-auto bg-[#3DDC97] text-black" : "bg-white text-black"}`}>
            {message.body}
          </p>
        ))}
      </div>
      {blueTick ? (
        <form
          className="mt-4 flex gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            void sendConversationMessage(conversationId, body).then((result) => {
              if ("error" in result && result.error) setError(result.error);
              else {
                setBody("");
                setError(undefined);
                router.refresh();
              }
            });
          }}
        >
          <input className="input" value={body} onChange={(event) => setBody(event.target.value)} placeholder="Write a message" aria-label="Message" />
          <button className="btn-primary px-4">Send</button>
        </form>
      ) : (
        <p className="mt-4 rounded-2xl bg-white px-3 py-2 text-sm font-semibold text-black">Only blue tick members can send.</p>
      )}
      {error && <p className="mt-2 text-sm font-semibold text-white">{error}</p>}
    </main>
  );
}
