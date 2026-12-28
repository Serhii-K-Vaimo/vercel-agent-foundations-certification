"use client";

import type { ComponentProps } from "react";
import { AdminTerminal } from "@/components/admin-terminal";
import { AdminToolStatus } from "@/components/admin-tool-status";
import { ChatPanel } from "@/components/chat-panel";
import type { AdminAgentUIMessage } from "@/lib/admin-agent";
import { ADMIN_CHAT_KEY } from "@/lib/chat-storage";

const SUGGESTIONS = [
  "Which products have the highest return rate?",
  "Which top sellers are low on stock?",
  "Any urgent tickets still open?",
  "Summarize this week's revenue",
];

function AdminLink({ href, children }: ComponentProps<"a">) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className="font-medium underline underline-offset-4"
    >
      {children}
    </a>
  );
}

function renderPart(part: AdminAgentUIMessage["parts"][number]) {
  switch (part.type) {
    case "tool-searchProducts":
    case "tool-getAllCategories":
    case "tool-getSupportTickets":
    case "tool-getReturnsHistory":
    case "tool-getInventoryStock":
    case "tool-getSalesAnalytics":
    case "tool-saveMemory":
      return <AdminToolStatus part={part} />;
    case "tool-bash":
      return <AdminTerminal part={part} />;
    default:
      return null;
  }
}

export function AdminAgentChat() {
  return (
    <ChatPanel<AdminAgentUIMessage>
      api="/api/admin/chat"
      storageKey={ADMIN_CHAT_KEY}
      description="Ask about sales, stock, returns or support tickets."
      placeholder="Ask the admin agent"
      suggestions={SUGGESTIONS}
      link={AdminLink}
      renderPart={renderPart}
    />
  );
}
