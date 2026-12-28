"use client";

import type { UIToolInvocation } from "ai";
import Image from "next/image";
import { AgentLink } from "@/components/agent-link";
import { AgentToolStatus } from "@/components/agent-tool-status";
import { Badge } from "@/components/ui/badge";
import { formatPrice } from "@/lib/format";
import type { shoppingTools } from "@/lib/tools";

interface AgentProductCardProps {
  part: UIToolInvocation<(typeof shoppingTools)["getProductDetails"]>;
}

export function AgentProductCard({ part }: AgentProductCardProps) {
  if (part.state === "output-error") {
    return (
      <AgentToolStatus>
        Couldn&apos;t load this product. Please try again.
      </AgentToolStatus>
    );
  }
  if (part.state !== "output-available") {
    return <AgentToolStatus>Looking up product details…</AgentToolStatus>;
  }
  if ("error" in part.output) {
    return <AgentToolStatus>{part.output.error}</AgentToolStatus>;
  }

  const product = part.output;
  const [image, ...previews] = product.images;
  const stockLabel = !product.inStock
    ? "Out of stock"
    : product.lowStock
      ? `Low stock: only ${product.stock} left`
      : "In stock";

  return (
    <article className="overflow-hidden rounded-lg border border-border bg-card">
      {image && (
        <div className="relative aspect-video bg-secondary">
          <Image
            src={image}
            alt={product.name}
            fill
            sizes="28rem"
            className="object-contain"
          />
        </div>
      )}
      <div className="flex flex-col gap-3 p-4">
        {previews.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {previews.map((src, i) => (
              <Image
                key={src}
                src={src}
                alt={`${product.name}, image ${i + 2}`}
                width={56}
                height={56}
                className="size-14 rounded-md bg-secondary object-cover"
              />
            ))}
          </div>
        )}
        <div className="flex items-start justify-between gap-3">
          <h3 className="min-w-0">
            <AgentLink href={`/products/${product.id}`}>
              {product.name}
            </AgentLink>
          </h3>
          <span>{formatPrice(product.price, product.currency)}</span>
        </div>
        <p className="text-muted-foreground">{product.description}</p>
        <p>{stockLabel}</p>
        {product.tags.length > 0 && (
          <ul aria-label="Tags" className="flex flex-wrap gap-1">
            {product.tags.map((tag) => (
              <li key={tag}>
                <Badge
                  variant="secondary"
                  className="whitespace-normal wrap-anywhere"
                >
                  {tag}
                </Badge>
              </li>
            ))}
          </ul>
        )}
      </div>
    </article>
  );
}
