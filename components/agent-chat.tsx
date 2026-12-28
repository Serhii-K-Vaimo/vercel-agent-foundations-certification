"use client";

import { isToolUIPart } from "ai";
import { useRef, useState } from "react";
import type { StickToBottomContext } from "use-stick-to-bottom";
import { AgentLink } from "@/components/agent-link";
import { AgentProductCard } from "@/components/agent-product-card";
import { AgentProductList } from "@/components/agent-product-list";
import { AgentReturnNotice } from "@/components/agent-return-notice";
import { AgentToolStatus } from "@/components/agent-tool-status";
import {
  Conversation,
  ConversationContent,
  ConversationEmptyState,
  ConversationScrollButton,
} from "@/components/ai-elements/conversation";
import {
  Message,
  MessageContent,
  MessageResponse,
} from "@/components/ai-elements/message";
import {
  PromptInput,
  PromptInputBody,
  PromptInputFooter,
  PromptInputSubmit,
  PromptInputTextarea,
  PromptInputTools,
} from "@/components/ai-elements/prompt-input";
import { Suggestion } from "@/components/ai-elements/suggestion";
import { ChatError } from "@/components/chat-error";
import { Button } from "@/components/ui/button";
import { useDurableChat } from "@/hooks/use-durable-chat";
import type { ShoppingAgentUIMessage } from "@/lib/agent";

const SUGGESTIONS = [
  "Show me hoodies",
  "What categories do you have?",
  "I want to return an order",
];

// Streamdown opens links in a new tab behind a warning dialog.
const markdownComponents = { a: AgentLink };

type MessagePart = ShoppingAgentUIMessage["parts"][number];

function isRunningTool(part: MessagePart) {
  return (
    isToolUIPart(part) &&
    (part.state === "input-streaming" || part.state === "input-available")
  );
}

interface AgentMessagePartProps {
  part: MessagePart;
  isActive: boolean;
}

function AgentMessagePart({ part, isActive }: AgentMessagePartProps) {
  // A failed reply leaves its tools in a running state.
  if (!isActive && isRunningTool(part)) return null;

  switch (part.type) {
    case "text":
      return (
        <MessageResponse
          components={markdownComponents}
          controls={false}
          remend={{ linkMode: "text-only" }}
        >
          {part.text}
        </MessageResponse>
      );
    case "tool-searchProducts":
      return <AgentProductList part={part} />;
    case "tool-getProductDetails":
      return <AgentProductCard part={part} />;
    case "tool-returnOrder":
      return <AgentReturnNotice part={part} />;
    case "tool-getAllCategories":
      return <AgentToolStatus>{categoriesStatus(part)}</AgentToolStatus>;
    default:
      return null;
  }
}

function categoriesStatus(
  part: Extract<MessagePart, { type: "tool-getAllCategories" }>,
) {
  if (part.state === "output-error") return "Couldn't load categories.";
  if (part.state !== "output-available") return "Looking up categories…";
  if ("error" in part.output) return part.output.error;
  return `Found ${part.output.categories.length} categories`;
}

// Text and running tools already show that the agent is working.
function showsProgress(part: MessagePart | undefined) {
  if (!part) return false;
  return part.type === "text" ? part.text !== "" : isRunningTool(part);
}

export function AgentChat() {
  const [input, setInput] = useState("");
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const scrollRef = useRef<StickToBottomContext>(null);
  const { messages, status, isBusy, send, retry, reset } =
    useDurableChat<ShoppingAgentUIMessage>({
      api: "/api/chat",
      storageKey: "shop-chat",
    });

  const isThinking =
    status === "submitted" ||
    (status === "streaming" && !showsProgress(messages.at(-1)?.parts.at(-1)));

  const handleSend = (text: string) => {
    if (isBusy || !text.trim()) return;
    setInput("");
    void send(text);
    void scrollRef.current?.scrollToBottom();
    inputRef.current?.focus();
  };

  const handleRetry = () => {
    void retry();
    inputRef.current?.focus();
  };

  const handleReset = () => {
    reset();
    inputRef.current?.focus();
  };

  return (
    <div className="flex h-full min-h-0 flex-col">
      <Conversation className="flex-1" contextRef={scrollRef}>
        <ConversationContent>
          {messages.length === 0 && (
            <ConversationEmptyState>
              <h3 className="text-sm font-medium">How can I help?</h3>
              <p className="text-sm text-muted-foreground">
                Ask about products or returns.
              </p>
              {SUGGESTIONS.map((s) => (
                <Suggestion key={s} suggestion={s} onClick={handleSend} />
              ))}
            </ConversationEmptyState>
          )}
          {messages.map((message) => (
            <Message key={message.id} from={message.role}>
              <MessageContent className="wrap-break-word group-[.is-assistant]:w-full">
                {message.parts.map((part, i) => (
                  <AgentMessagePart
                    key={i}
                    part={part}
                    isActive={isBusy && message === messages.at(-1)}
                  />
                ))}
              </MessageContent>
            </Message>
          ))}
          {isThinking && (
            <p aria-live="polite" className="text-sm text-muted-foreground">
              Thinking…
            </p>
          )}
          {status === "error" && <ChatError onRetry={handleRetry} />}
        </ConversationContent>
        <ConversationScrollButton aria-label="Scroll to latest message" />
      </Conversation>

      <div className="border-t p-3">
        <PromptInput onSubmit={({ text }) => handleSend(text)}>
          <PromptInputBody>
            <PromptInputTextarea
              ref={inputRef}
              aria-label="Message"
              value={input}
              onChange={(e) => setInput(e.currentTarget.value)}
              placeholder="Ask the agent"
            />
          </PromptInputBody>
          <PromptInputFooter>
            <PromptInputTools>
              {messages.length > 0 && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={isBusy}
                  onClick={handleReset}
                >
                  New chat
                </Button>
              )}
            </PromptInputTools>
            <PromptInputSubmit
              aria-label="Send message"
              status={isBusy ? "submitted" : "ready"}
              disabled={isBusy || !input.trim()}
            />
          </PromptInputFooter>
        </PromptInput>
      </div>
    </div>
  );
}
