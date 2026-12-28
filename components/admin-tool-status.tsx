"use client";

import { AgentToolStatus } from "@/components/agent-tool-status";
import type { AdminAgentUIMessage } from "@/lib/admin-agent";

type MessagePart = AdminAgentUIMessage["parts"][number];
type ToolPart = Exclude<
  Extract<MessagePart, { type: `tool-${string}` }>,
  { type: "tool-bash" }
>;
type FinishedPart = Extract<ToolPart, { state: "output-available" }>;

const SUBJECTS: Record<ToolPart["type"], string> = {
  "tool-searchProducts": "products",
  "tool-getAllCategories": "categories",
  "tool-getSupportTickets": "support tickets",
  "tool-getReturnsHistory": "returns",
  "tool-getInventoryStock": "stock",
  "tool-getSalesAnalytics": "sales",
};

const dateFormat = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  timeZone: "UTC",
});

function formatRange({ from, to }: { from: string; to: string }) {
  return dateFormat.formatRange(new Date(from), new Date(to));
}

function plural(count: number, one: string, many = `${one}s`) {
  return `${count} ${count === 1 ? one : many}`;
}

function resultText(part: FinishedPart) {
  if ("error" in part.output) {
    return `Couldn't load ${SUBJECTS[part.type]}: ${part.output.error}`;
  }
  switch (part.type) {
    case "tool-searchProducts":
      return `Found ${plural(part.output.count, "product")}`;
    case "tool-getAllCategories":
      return `Found ${plural(part.output.categories.length, "category", "categories")}`;
    case "tool-getSupportTickets":
    case "tool-getReturnsHistory": {
      const { count, range, truncated } = part.output;
      const rows = plural(
        count,
        part.type === "tool-getReturnsHistory" ? "return" : "support ticket",
      );
      return `Loaded ${rows}${truncated ? " (limit reached)" : ""}, ${formatRange(range)}`;
    }
    case "tool-getInventoryStock":
      return `Loaded current stock of ${plural(part.output.count, "product")}`;
    case "tool-getSalesAnalytics":
      return `Loaded sales of ${plural(part.output.count, "product")}, ${formatRange(part.output.range)}`;
  }
}

export function AdminToolStatus({ part }: { part: ToolPart }) {
  const subject = SUBJECTS[part.type];
  if (part.state === "output-error") {
    return <AgentToolStatus>Couldn&apos;t load {subject}.</AgentToolStatus>;
  }
  if (part.state !== "output-available") {
    return <AgentToolStatus>Loading {subject}…</AgentToolStatus>;
  }
  return <AgentToolStatus>{resultText(part)}</AgentToolStatus>;
}
