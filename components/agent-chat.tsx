"use client";

import { useChat } from "@ai-sdk/react";
import { WorkflowChatTransport } from "@ai-sdk/workflow/client";
import { useRef, useState } from "react";
import type { StickToBottomContext } from "use-stick-to-bottom";
import { AgentLink } from "@/components/agent-link";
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
import type { ShoppingAgentUIMessage } from "@/lib/agent";

const SUGGESTIONS = [
  "Show me hoodies",
  "What categories do you have?",
  "I want to return an order",
];

// The default transport rejects the reset-step parts of a workflow stream.
const transport = new WorkflowChatTransport<ShoppingAgentUIMessage>({
  api: "/api/chat",
});

// Streamdown opens links in a new tab behind a warning dialog.
const markdownComponents = { a: AgentLink };

export function AgentChat() {
  const [input, setInput] = useState("");
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const scrollRef = useRef<StickToBottomContext>(null);
  const { messages, status, sendMessage, regenerate } =
    useChat<ShoppingAgentUIMessage>({ transport });

  const isBusy = status === "submitted" || status === "streaming";
  const lastPart = messages.at(-1)?.parts.at(-1);
  const isWriting =
    status === "streaming" && lastPart?.type === "text" && !!lastPart.text;

  const send = (text: string) => {
    if (isBusy || !text.trim()) return;
    setInput("");
    void sendMessage({ text });
    void scrollRef.current?.scrollToBottom();
    inputRef.current?.focus();
  };

  const retry = () => {
    void regenerate();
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
                <Suggestion key={s} suggestion={s} onClick={send} />
              ))}
            </ConversationEmptyState>
          )}
          {messages.map((message) => (
            <Message key={message.id} from={message.role}>
              <MessageContent className="wrap-break-word">
                {message.parts.map((part, i) =>
                  part.type === "text" ? (
                    <MessageResponse
                      key={i}
                      components={markdownComponents}
                      controls={false}
                      remend={{ linkMode: "text-only" }}
                    >
                      {part.text}
                    </MessageResponse>
                  ) : null,
                )}
              </MessageContent>
            </Message>
          ))}
          {isBusy && !isWriting && (
            <p aria-live="polite" className="text-sm text-muted-foreground">
              Thinking…
            </p>
          )}
          {status === "error" && <ChatError onRetry={retry} />}
        </ConversationContent>
        <ConversationScrollButton aria-label="Scroll to latest message" />
      </Conversation>

      <div className="border-t p-3">
        <PromptInput onSubmit={({ text }) => send(text)}>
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
            <PromptInputTools />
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
