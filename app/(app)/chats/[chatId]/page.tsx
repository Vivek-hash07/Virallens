import type { Metadata } from "next";
import { Suspense } from "react";
import { ChatRoute } from "@/components/chats/chat-screen";

export const metadata: Metadata = { title: "Chat" };

export default function ChatPage() {
  return (
    // ChatRoute reads the route params and ?q= on the client.
    <Suspense>
      <ChatRoute />
    </Suspense>
  );
}
