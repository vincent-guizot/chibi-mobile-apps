"use client";

import { use } from "react";
import { useConversation } from "@/hooks/use-chat";
import { ChatRoom } from "@/components/chat/ChatRoom";
import { PageHeader } from "@/components/layout/PageHeader";
import { ErrorState, LoadingBlock } from "@/components/layout/states";

export default function ChatRoomPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { data, isLoading, error, refetch } = useConversation(id);
  if (isLoading) return <LoadingBlock />;
  if (error || !data)
    return (
      <>
        <PageHeader bar title="Chat" back="/chat" />
        <ErrorState error={error} onRetry={() => refetch()} />
      </>
    );
  return <ChatRoom conversation={data} />;
}
