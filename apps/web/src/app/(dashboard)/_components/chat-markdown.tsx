"use client";

import { memo, useMemo, type ComponentProps } from "react";
import { Streamdown, defaultRehypePlugins, type ExtraProps } from "streamdown";
import { code } from "@streamdown/code";
import type { ChatSource } from "@/features/chat";
import { CitationPill } from "./citation-pill";
import { rehypeCitations } from "./rehype-citations";

interface ChatMarkdownProps {
  content: string;
  sources?: ChatSource[];
  isStreaming?: boolean;
  onSelectSource?: (citation: number) => void;
}

const STREAMDOWN_PLUGINS = { code } as const;
const REHYPE_PLUGINS = [
  ...Object.values(defaultRehypePlugins),
  rehypeCitations,
];

export const ChatMarkdown = memo(function ChatMarkdown({
  content,
  sources,
  isStreaming = false,
  onSelectSource,
}: ChatMarkdownProps) {
  const components = useMemo(
    () => ({
      a: ({
        node,
        href,
        children,
        ...props
      }: ComponentProps<"a"> & ExtraProps) => {
        const citation = node?.properties.dataCitation;
        if (typeof citation === "number") {
          return (
            <CitationPill
              citation={citation}
              source={sources?.find((source) => source.citation === citation)}
              onSelectSource={onSelectSource}
            />
          );
        }

        return (
          <a
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium text-accent-600 underline underline-offset-4 hover:text-accent-700 dark:text-accent-400 dark:hover:text-accent-300"
            {...props}
          >
            {children}
          </a>
        );
      },
    }),
    [sources, onSelectSource]
  );

  return (
    <Streamdown
      mode={isStreaming ? "streaming" : "static"}
      plugins={STREAMDOWN_PLUGINS}
      rehypePlugins={REHYPE_PLUGINS}
      components={components}
      isAnimating={isStreaming}
      caret={isStreaming ? "block" : undefined}
      className={[
        "space-y-3 text-sm leading-relaxed text-zinc-800 dark:text-zinc-200",
        "**:data-[streamdown=heading-1]:mt-5 **:data-[streamdown=heading-1]:mb-1.5 **:data-[streamdown=heading-1]:text-lg **:data-[streamdown=heading-1]:font-semibold **:data-[streamdown=heading-1]:tracking-tight **:data-[streamdown=heading-1]:text-zinc-900 dark:**:data-[streamdown=heading-1]:text-zinc-100",
        "**:data-[streamdown=heading-2]:mt-4 **:data-[streamdown=heading-2]:mb-1.5 **:data-[streamdown=heading-2]:text-base **:data-[streamdown=heading-2]:font-semibold **:data-[streamdown=heading-2]:tracking-tight **:data-[streamdown=heading-2]:text-zinc-900 dark:**:data-[streamdown=heading-2]:text-zinc-100",
        "**:data-[streamdown=heading-3]:mt-3.5 **:data-[streamdown=heading-3]:mb-1 **:data-[streamdown=heading-3]:text-sm **:data-[streamdown=heading-3]:font-semibold **:data-[streamdown=heading-3]:text-zinc-900 dark:**:data-[streamdown=heading-3]:text-zinc-100",
        "**:data-[streamdown=unordered-list]:my-2 **:data-[streamdown=unordered-list]:space-y-1.5 **:data-[streamdown=unordered-list]:pl-5",
        "**:data-[streamdown=ordered-list]:my-2 **:data-[streamdown=ordered-list]:space-y-1.5 **:data-[streamdown=ordered-list]:pl-5",
        "**:data-[streamdown=list-item]:[&>p]:my-0",
        "**:data-[streamdown=strong]:font-semibold **:data-[streamdown=strong]:text-zinc-900 dark:**:data-[streamdown=strong]:text-zinc-100",
        "**:data-[streamdown=inline-code]:rounded-md **:data-[streamdown=inline-code]:border **:data-[streamdown=inline-code]:border-zinc-200/80 **:data-[streamdown=inline-code]:bg-zinc-100/80 **:data-[streamdown=inline-code]:px-1.5 **:data-[streamdown=inline-code]:py-0.5 **:data-[streamdown=inline-code]:font-mono **:data-[streamdown=inline-code]:text-[0.82em] **:data-[streamdown=inline-code]:text-zinc-800 dark:**:data-[streamdown=inline-code]:border-zinc-700/80 dark:**:data-[streamdown=inline-code]:bg-zinc-800/80 dark:**:data-[streamdown=inline-code]:text-zinc-200",
        "**:data-[streamdown=code-block]:my-3 **:data-[streamdown=code-block]:overflow-hidden **:data-[streamdown=code-block]:rounded-xl **:data-[streamdown=code-block]:border **:data-[streamdown=code-block]:border-zinc-200/80 dark:**:data-[streamdown=code-block]:border-zinc-800",
        "**:data-[streamdown=blockquote]:my-3 **:data-[streamdown=blockquote]:border-l-2 **:data-[streamdown=blockquote]:border-zinc-300 **:data-[streamdown=blockquote]:pl-3.5 **:data-[streamdown=blockquote]:text-zinc-600 dark:**:data-[streamdown=blockquote]:border-zinc-700 dark:**:data-[streamdown=blockquote]:text-zinc-400",
        "**:data-[streamdown=table-wrapper]:my-3 **:data-[streamdown=table-wrapper]:rounded-xl **:data-[streamdown=table-wrapper]:border **:data-[streamdown=table-wrapper]:border-zinc-200/80 dark:**:data-[streamdown=table-wrapper]:border-zinc-800",
      ].join(" ")}
    >
      {content}
    </Streamdown>
  );
});
