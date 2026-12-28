"use client";

import type { UIToolInvocation } from "ai";
import { CheckIcon, XIcon } from "lucide-react";
import { Spinner } from "@/components/ui/spinner";
import type { adminTools } from "@/lib/admin-tools";

interface AdminTerminalProps {
  part: UIToolInvocation<(typeof adminTools)["bash"]>;
}

function TerminalStatus({ part }: AdminTerminalProps) {
  if (part.state === "output-error") {
    return (
      <>
        <XIcon aria-hidden className="size-3.5 text-red-400" />
        Failed: the sandbox could not run the command
      </>
    );
  }
  if (part.state !== "output-available") {
    return (
      <>
        <Spinner aria-hidden className="size-3.5" />
        Running…
      </>
    );
  }
  if (part.output.exitCode !== 0) {
    return (
      <>
        <XIcon aria-hidden className="size-3.5 text-red-400" />
        Failed (exit code {part.output.exitCode})
      </>
    );
  }
  return (
    <>
      <CheckIcon aria-hidden className="size-3.5 text-green-400" />
      Done
    </>
  );
}

function TerminalBlock({ label, text }: { label: string; text: string }) {
  // A focusable block can also be scrolled with the keyboard.
  return (
    <pre
      role="group"
      aria-label={label}
      tabIndex={0}
      className="max-h-60 overflow-auto border-t border-neutral-800 p-3 font-mono whitespace-pre outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
    >
      {text}
    </pre>
  );
}

export function AdminTerminal({ part }: AdminTerminalProps) {
  const command = part.input?.command;
  const output = part.state === "output-available" ? part.output : null;

  return (
    <div className="min-w-0 overflow-hidden rounded-lg bg-neutral-950 text-xs text-neutral-100">
      <p className="flex items-center gap-2 px-3 py-2">
        <TerminalStatus part={part} />
      </p>
      {command && <TerminalBlock label="Command" text={`$ ${command}`} />}
      {output?.stdout && <TerminalBlock label="Output" text={output.stdout} />}
      {output?.stderr && (
        <TerminalBlock label="Error output" text={output.stderr} />
      )}
    </div>
  );
}
