// The editor remounts when a conversation changes between welcome and history.
// Only the editor subscribes, so typing doesn't re-render the transcript.
export function createConversationDraftStore() {
  let value = "";
  let revision = 0;
  const listeners = new Set<() => void>();

  function setValue(next: string) {
    if (next === value) return;
    value = next;
    revision++;
    for (const listener of listeners) listener();
  }

  function beginSubmission(text: string, fromEditor: boolean) {
    if (fromEditor) setValue("");
    const submittedRevision = ++revision;

    // Even an edit followed by a delete should prevent stale draft recovery.
    return function recoverDraft() {
      if (revision === submittedRevision && !value.trim()) setValue(text);
    };
  }

  return {
    getSnapshot: () => value,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    setValue,
    beginSubmission,
  };
}

export type ConversationDraftStore = ReturnType<
  typeof createConversationDraftStore
>;
