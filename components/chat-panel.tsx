"use client";

import { isToolUIPart, type UIMessage } from "ai";
import {
  type ComponentProps,
  type ComponentType,
  Fragment,
  type ReactNode,
  useMemo,
  useRef,
  useState,
} from "react";
import type { StickToBottomContext } from "use-stick-to-bottom";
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

interface ChatPanelProps<M extends UIMessage> {
  api: string;
  storageKey: string;
  description: string;
  placeholder: string;
  suggestions: string[];
  link: ComponentType<ComponentProps<"a">>;
  renderPart: (part: M["parts"][number]) => ReactNode;
}

function isRunningTool(part: UIMessage["parts"][number]) {
  return (
    isToolUIPart(part) &&
    (part.state === "input-streaming" || part.state === "input-available")
  );
}

// Text and running tools already show that the agent is working.
function showsProgress(part: UIMessage["parts"][number] | undefined) {
  if (!part) return false;
  return part.type === "text" ? part.text !== "" : isRunningTool(part);
}

export function ChatPanel<M extends UIMessage>({
  api,
  storageKey,
  description,
  placeholder,
  suggestions,
  link,
  renderPart,
}: ChatPanelProps<M>) {
  const [input, setInput] = useState("");
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const scrollRef = useRef<StickToBottomContext>(null);
  const { messages, status, isBusy, send, retry, reset } = useDurableChat<M>({
    api,
    storageKey,
  });
  // Streamdown opens links in a new tab behind a warning dialog.
  // Images load without a click, so a URL in customer text could leak data.
  const markdownComponents = useMemo(
    () => ({ a: link, img: () => null }),
    [link],
  );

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

  const showPart = (part: M["parts"][number], isActive: boolean) => {
    if (part.type === "text") {
      return (
        <MessageResponse
          components={markdownComponents}
          controls={false}
          remend={{ linkMode: "text-only" }}
        >
          {part.text}
        </MessageResponse>
      );
    }
    // A failed reply leaves its tools in a running state.
    return !isActive && isRunningTool(part) ? null : renderPart(part);
  };

  return (
    <div className="flex h-full min-h-0 flex-col">
      <Conversation className="flex-1" contextRef={scrollRef}>
        <ConversationContent>
          {messages.length === 0 && (
            <ConversationEmptyState>
              <h3 className="text-sm font-medium">How can I help?</h3>
              <p className="text-sm text-muted-foreground">{description}</p>
              {suggestions.map((s) => (
                <Suggestion
                  key={s}
                  suggestion={s}
                  onClick={handleSend}
                  className="h-auto min-h-8 whitespace-normal py-1.5"
                />
              ))}
            </ConversationEmptyState>
          )}
          {messages.map((message) => (
            <Message key={message.id} from={message.role}>
              <MessageContent className="wrap-break-word group-[.is-assistant]:w-full">
                {message.parts.map((part, i) => (
                  <Fragment key={i}>
                    {showPart(part, isBusy && message === messages.at(-1))}
                  </Fragment>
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
              placeholder={placeholder}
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
