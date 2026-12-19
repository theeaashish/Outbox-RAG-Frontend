# Outbox RAG Frontend

Outbox is a workspace for asking questions about your PDFs. Organize documents into projects, chat with an indexed knowledge base, and inspect the sources cited in each answer.

![Outbox dashboard showing the sidebar projects list, conversation history for Bullmq Doc, and a new chat for Learn SQL with prompt starters](docs/images/dashboard.png)

## Features

- **Project workspaces** keep each knowledge base and its conversations together. Use Quick Search in the sidebar to find projects and chats.
- **PDF ingestion** lets you upload documents and track their indexing status in the Knowledge Base panel.
- **Streaming chat** shows answers as they arrive and lets you choose among the models available from the API.
- **Source citations** let you inspect the document excerpts behind an answer through inline citations and the Sources panel.

## Local development

You’ll need Bun 1.4 or newer, Node.js 24, and a running Outbox API. For a local backend, follow the setup guide and start the API, Celery worker, and scheduler so uploaded PDFs can be indexed. [Outbox RAG backend setup](https://github.com/theeaashish/Outbox-RAG#8-local-development-setup)

1. Clone the frontend and install its dependencies.

   ```bash
   git clone https://github.com/theeaashish/Outbox-RAG-Frontend.git
   cd Outbox-RAG-Frontend
   bun install
   ```

2. Create `apps/web/.env.local` with the API’s base URL. Use the same hostname for the frontend and API in local development so session cookies work across ports.

   ```dotenv
   NEXT_PUBLIC_API_URL=http://localhost:8000
   ```

   If the API uses a custom session cookie name, set `SESSION_COOKIE_NAME` to the same value. If you use a custom frontend origin, add it to the backend’s `CORS_ORIGINS`.

3. Start the frontend from the repository root.

   ```bash
   bun run dev:next
   ```

   Open [http://localhost:3000](http://localhost:3000), create an account, and start a project. Upload a PDF, wait for it to be indexed, then ask a question and open a citation in the answer.

## Repository layout

The app uses Next.js App Router, React, and TypeScript. Tailwind CSS styles the interface, TanStack Query manages API state, and TanStack AI handles streaming chat. Bun and Turborepo manage the workspace.

| Path                    | Purpose                                                       |
| ----------------------- | ------------------------------------------------------------- |
| `apps/web/src/app`      | Landing page, authentication routes, and dashboard            |
| `apps/web/src/features` | API integrations for auth, projects, documents, and chat      |
| `packages/ui`           | Shared React components and theme styles                      |
| `packages/env`          | Environment variable schemas                                  |
| `tooling`               | Shared TypeScript, ESLint, Prettier, and Vitest configuration |

## Commands

Run these from the repository root.

| Command             | Purpose                           |
| ------------------- | --------------------------------- |
| `bun run dev:next`  | Start the Next.js development app |
| `bun run build`     | Build the workspace               |
| `bun run lint`      | Run ESLint across workspaces      |
| `bun run typecheck` | Check TypeScript types            |
| `bun run test`      | Run workspace test scripts        |
| `bun run format`    | Check workspace formatting        |
