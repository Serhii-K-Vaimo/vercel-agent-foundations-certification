"use client";

import type { UIToolInvocation } from "ai";
import { AgentToolStatus } from "@/components/agent-tool-status";
import type { shoppingTools } from "@/lib/tools";

interface AgentReturnNoticeProps {
  part: UIToolInvocation<(typeof shoppingTools)["returnOrder"]>;
}

export function AgentReturnNotice({ part }: AgentReturnNoticeProps) {
  if (part.state === "output-error") {
    return (
      <AgentToolStatus>
        Couldn&apos;t start the return. Please try again.
      </AgentToolStatus>
    );
  }
  if (part.state !== "output-available") {
    return <AgentToolStatus>Checking your order…</AgentToolStatus>;
  }
  if ("error" in part.output) {
    return <AgentToolStatus>{part.output.error}</AgentToolStatus>;
  }

  const { orderId, status } = part.output;
  return (
    <div className="rounded-lg border border-border bg-card p-4">
      <p className="font-medium">
        {status === "filed" ? "Return started" : "Return already requested"}
      </p>
      <p className="mt-1 text-muted-foreground">
        {status === "filed"
          ? `We are processing the return for order ${orderId}.`
          : `We already have a return request for order ${orderId}.`}
      </p>
    </div>
  );
}
