"use client";

import {
  createElement,
  memo,
  useMemo,
  useEffect,
  useState,
  type ComponentProps,
} from "react";
import {
  Streamdown,
  defaultComponents,
  defaultRehypePlugins,
  type ExtraProps,
  type PluginConfig,
} from "streamdown";

import type { ChatSource } from "@/features/chat";
import { CitationPill } from "./citation-pill";
import { rehypeCitations } from "./rehype-citations";
import { rehypeTableLabels } from "./rehype-table-labels";

interface ChatMarkdownProps {
  content: string;
  sources?: ChatSource[];
  isStreaming?: boolean;
  onSelectSource?: (citation: number) => void;
}

// Kept outside the component so references stay stable across renders.
const loadCodePlugin = () => import("@streamdown/code");
const NO_PLUGINS: PluginConfig = {};
function useMarkdownPlugins(content: string) {
  const [plugins, setPlugins] = useState(NO_PLUGINS);
  const hasCode = /```|~~~/.test(content);
  useEffect(() => {
    if (!hasCode || plugins.code) return;
    let active = true;
    void loadCodePlugin()
      .then(({ code }) => {
        if (active) setPlugins({ code });
      })
      .catch(() => {
        // Plain code remains readable when the optional highlighter fails.
      });
    return () => {
      active = false;
    };
  }, [hasCode, plugins]);
  return plugins;
}

// Fade new words in with a soft blur while streaming.
const STREAM_ANIMATION = {
  animation: "blurIn",
  duration: 150,
  easing: "ease-out",
};

// Keep Streamdown's security defaults, then run our own transforms.
const REHYPE_PLUGINS = [
  ...Object.values(defaultRehypePlugins),
  rehypeTableLabels,
  rehypeCitations,
];

// Block model-generated images to prevent data leaks through image URLs.
const BLOCKED_ELEMENTS = ["img"];

const LINK_CLASS =
  "cursor-pointer font-medium text-accent-600 underline underline-offset-4 hover:text-accent-700 dark:text-accent-400 dark:hover:text-accent-300";

// Styles for Streamdown's elements, one group per element.
const MARKDOWN_CLASS = [
  "chat-markdown space-y-3 text-[14px] leading-[1.65] text-neutral-800 dark:text-neutral-200",
  "**:data-[streamdown=heading-1]:mt-5 **:data-[streamdown=heading-1]:mb-1.5 **:data-[streamdown=heading-1]:text-lg **:data-[streamdown=heading-1]:font-semibold **:data-[streamdown=heading-1]:tracking-tight **:data-[streamdown=heading-1]:text-neutral-950 dark:**:data-[streamdown=heading-1]:text-neutral-50",
  "**:data-[streamdown=heading-2]:mt-4 **:data-[streamdown=heading-2]:mb-1.5 **:data-[streamdown=heading-2]:text-base **:data-[streamdown=heading-2]:font-semibold **:data-[streamdown=heading-2]:tracking-tight **:data-[streamdown=heading-2]:text-neutral-950 dark:**:data-[streamdown=heading-2]:text-neutral-50",
  "**:data-[streamdown=heading-3]:mt-3.5 **:data-[streamdown=heading-3]:mb-1 **:data-[streamdown=heading-3]:text-sm **:data-[streamdown=heading-3]:font-semibold **:data-[streamdown=heading-3]:text-neutral-950 dark:**:data-[streamdown=heading-3]:text-neutral-50",
  "**:data-[streamdown=unordered-list]:my-2 **:data-[streamdown=unordered-list]:space-y-1.5 **:data-[streamdown=unordered-list]:pl-5",
  "**:data-[streamdown=ordered-list]:my-2 **:data-[streamdown=ordered-list]:space-y-1.5 **:data-[streamdown=ordered-list]:pl-5",
  "**:data-[streamdown=list-item]:[&>p]:my-0",
  "**:data-[streamdown=strong]:font-semibold **:data-[streamdown=strong]:text-neutral-950 dark:**:data-[streamdown=strong]:text-neutral-50",
  "**:data-[streamdown=inline-code]:rounded-md **:data-[streamdown=inline-code]:bg-black/5 **:data-[streamdown=inline-code]:px-1.5 **:data-[streamdown=inline-code]:py-0.5 **:data-[streamdown=inline-code]:font-mono **:data-[streamdown=inline-code]:text-[0.82em] **:data-[streamdown=inline-code]:text-neutral-900 dark:**:data-[streamdown=inline-code]:bg-white/8 dark:**:data-[streamdown=inline-code]:text-neutral-100",
  "**:data-[streamdown=code-block]:my-3 **:data-[streamdown=code-block]:overflow-hidden **:data-[streamdown=code-block]:rounded-xl **:data-[streamdown=code-block]:border **:data-[streamdown=code-block]:border-black/[0.07] dark:**:data-[streamdown=code-block]:border-white/[0.07]",
  "**:data-[streamdown=blockquote]:my-3 **:data-[streamdown=blockquote]:border-l-2 **:data-[streamdown=blockquote]:border-neutral-300 **:data-[streamdown=blockquote]:pl-3.5 **:data-[streamdown=blockquote]:text-neutral-600 dark:**:data-[streamdown=blockquote]:border-neutral-700 dark:**:data-[streamdown=blockquote]:text-neutral-400",
  "**:data-[streamdown=table-wrapper]:my-3 **:data-[streamdown=table-wrapper]:gap-1 **:data-[streamdown=table-wrapper]:border-0 **:data-[streamdown=table-wrapper]:bg-transparent **:data-[streamdown=table-wrapper]:p-0",
].join(" ");

export const ChatMarkdown = memo(function ChatMarkdown({
  content,
  sources,
  isStreaming = false,
  onSelectSource,
}: ChatMarkdownProps) {
  const plugins = useMarkdownPlugins(content);
  const components = useMemo(
    () => ({
      a: (props: ComponentProps<"a"> & ExtraProps) => {
        // Citation links render as pills.
        const citation = props.node?.properties.dataCitation;
        if (typeof citation === "number") {
          return (
            <CitationPill
              citation={citation}
              source={sources?.find((source) => source.citation === citation)}
              onSelectSource={onSelectSource}
            />
          );
        }

        // Default link keeps the safety popup and half-streamed link handling.
        return createElement(defaultComponents.a!, {
          ...props,
          className: LINK_CLASS,
        });
      },
    }),
    [sources, onSelectSource]
  );

  return (
    <Streamdown
      mode={isStreaming ? "streaming" : "static"}
      plugins={plugins}
      rehypePlugins={REHYPE_PLUGINS}
      disallowedElements={BLOCKED_ELEMENTS}
      components={components}
      tableMaxHeight={0}
      animated={isStreaming && STREAM_ANIMATION}
      isAnimating={isStreaming}
      caret="block"
      className={MARKDOWN_CLASS}
    >
      {content}
    </Streamdown>
  );
});
