"use client";

import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { ChatView } from "@/components/app/ChatView";

function NewChat() {
  const doc = useSearchParams().get("doc") ?? undefined;
  return <ChatView key={doc ?? "all"} initialDocId={doc} />;
}

export default function ChatPage() {
  return (
    <Suspense>
      <NewChat />
    </Suspense>
  );
}
