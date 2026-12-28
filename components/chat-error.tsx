"use client";

import { Button } from "@/components/ui/button";
import { RUN_FAILED_MESSAGE } from "@/lib/chat-errors";

export function ChatError({ onRetry }: { onRetry: () => void }) {
  return (
    <div
      role="alert"
      className="flex items-center justify-between gap-3 rounded-lg border border-destructive/50 p-3 text-sm"
    >
      <p>{RUN_FAILED_MESSAGE}</p>
      <Button type="button" variant="outline" size="sm" onClick={onRetry}>
        Retry
      </Button>
    </div>
  );
}
