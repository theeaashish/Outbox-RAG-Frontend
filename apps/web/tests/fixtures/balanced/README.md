# Balanced RAG AG-UI Fixture Traces

Sanitized SDK-validated SSE traces imported verbatim from the backend handoff document so frontend tests remain self-contained.

- **Source:** `basic-rag/docs/development/balanced-rag-frontend-handoff.md` (§§6.1–6.6)
- **Backend baseline commit:** `ed6f4d1`
- **Format:** Compact JSONL (one AG-UI event JSON object per line, synthetic UUIDs and content)

| Fixture                      | Handoff section | Notes                                                                                                                                                                     |
| ---------------------------- | --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ordinary-success.jsonl`     | §6.1            | Full non-refined Balanced success (two initial queries)                                                                                                                   |
| `refined-success.jsonl`      | §6.2            | Full refined Balanced success (second `retrieving` step)                                                                                                                  |
| `degraded-retrieval.jsonl`   | §6.3            | Full partial search failure followed by successful answer                                                                                                                 |
| `pre-token-failure.jsonl`    | §6.4            | Full failure before citations or text (`PROVIDER_ERROR`)                                                                                                                  |
| `generation-timeout.jsonl`   | §6.5            | **Abbreviated** controlled lifecycle example omitting prior `planning` events (`TOTAL_TIMEOUT` after `TOOL_CALL_END`)                                                     |
| `finalization-timeout.jsonl` | §6.6            | **Abbreviated** controlled lifecycle example omitting prior `planning` and `retrieving` events (`FINALIZATION_TIMEOUT` after `TEXT_MESSAGE_END`, without `sources.final`) |

When replaying traces through a mocked `fetch` with `ChatClient`, substitute the request's `threadId` and `runId` consistently on `RUN_STARTED`, `RUN_FINISHED`, and `CUSTOM(metadata).value.conversationId`, and emit each event as a properly framed SSE `data: <json>\n\n` message.
