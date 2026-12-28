"use client";

import { AgentLink } from "@/components/agent-link";
import { AgentProductCard } from "@/components/agent-product-card";
import { AgentProductList } from "@/components/agent-product-list";
import { AgentReturnNotice } from "@/components/agent-return-notice";
import { AgentToolStatus } from "@/components/agent-tool-status";
import { ChatPanel } from "@/components/chat-panel";
import type { ShoppingAgentUIMessage } from "@/lib/agent";
import { SHOP_CHAT_KEY } from "@/lib/chat-storage";

const SUGGESTIONS = [
  "Show me hoodies",
  "What categories do you have?",
  "I want to return an order",
];

type MessagePart = ShoppingAgentUIMessage["parts"][number];

function categoriesStatus(
  part: Extract<MessagePart, { type: "tool-getAllCategories" }>,
) {
  if (part.state === "output-error") return "Couldn't load categories.";
  if (part.state !== "output-available") return "Looking up categories…";
  if ("error" in part.output) return part.output.error;
  return `Found ${part.output.categories.length} categories`;
}

function renderPart(part: MessagePart) {
  switch (part.type) {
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

export function AgentChat() {
  return (
    <ChatPanel<ShoppingAgentUIMessage>
      api="/api/chat"
      storageKey={SHOP_CHAT_KEY}
      description="Ask about products or returns."
      placeholder="Ask the agent"
      suggestions={SUGGESTIONS}
      link={AgentLink}
      renderPart={renderPart}
    />
  );
}
