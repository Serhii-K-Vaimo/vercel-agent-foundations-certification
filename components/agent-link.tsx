"use client";

import Link from "next/link";
import type { ComponentProps } from "react";
import { useSidebar } from "@/components/ui/sidebar";

export function AgentLink({
  href,
  className = "font-medium underline underline-offset-4",
  children,
}: ComponentProps<"a">) {
  const { setOpenMobile } = useSidebar();

  // On mobile the panel covers the page that the link opens.
  return (
    <Link
      href={href ?? ""}
      onClick={() => setOpenMobile(false)}
      className={className}
    >
      {children}
    </Link>
  );
}
