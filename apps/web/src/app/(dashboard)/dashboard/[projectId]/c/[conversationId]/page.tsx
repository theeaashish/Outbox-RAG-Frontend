import { ConversationRouteGate } from "@/app/(dashboard)/_components/conversation-route-gate";

export default async function ConversationPage({
  params,
}: {
  params: Promise<{ projectId: string; conversationId: string }>;
}) {
  const { projectId, conversationId } = await params;
  return (
    <ConversationRouteGate
      key={`${projectId}-${conversationId}`}
      projectId={projectId}
      conversationId={conversationId}
    />
  );
}
