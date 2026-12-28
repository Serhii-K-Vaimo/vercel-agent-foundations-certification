"use client";

import type { UIToolInvocation } from "ai";
import Image from "next/image";
import { AgentLink } from "@/components/agent-link";
import { AgentToolStatus } from "@/components/agent-tool-status";
import { formatPrice } from "@/lib/format";
import type { shoppingTools } from "@/lib/tools";

interface AgentProductListProps {
  part: UIToolInvocation<(typeof shoppingTools)["searchProducts"]>;
}

export function AgentProductList({ part }: AgentProductListProps) {
  if (part.state === "output-error") {
    return (
      <AgentToolStatus>
        Couldn&apos;t load products. Please try again.
      </AgentToolStatus>
    );
  }
  if (part.state !== "output-available") {
    const target = part.input?.query || part.input?.category || "products";
    return <AgentToolStatus>Searching for {target}…</AgentToolStatus>;
  }
  if ("error" in part.output) {
    return <AgentToolStatus>{part.output.error}</AgentToolStatus>;
  }
  if (part.output.count === 0) {
    return <AgentToolStatus>No products found</AgentToolStatus>;
  }

  return (
    <ul className="max-h-80 divide-y divide-border overflow-y-auto rounded-lg border border-border bg-card">
      {part.output.products.map((product) => (
        <li key={product.id}>
          <AgentLink
            href={`/products/${product.id}`}
            className="flex items-center gap-3 p-2 hover:bg-accent focus-visible:bg-accent focus-visible:-outline-offset-2"
          >
            <div className="relative size-14 shrink-0 overflow-hidden rounded-md bg-secondary">
              {product.image && (
                <Image
                  src={product.image}
                  alt={product.name}
                  fill
                  sizes="56px"
                  className="object-cover"
                />
              )}
            </div>
            <span className="min-w-0 flex-1 font-medium">{product.name}</span>
            <span className="text-muted-foreground">
              {formatPrice(product.price, product.currency)}
            </span>
          </AgentLink>
        </li>
      ))}
    </ul>
  );
}
