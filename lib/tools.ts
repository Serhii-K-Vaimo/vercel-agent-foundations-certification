import { tool } from "ai";
import { getRun, start } from "workflow/api";
import { HookConflictError } from "workflow/errors";
import { z } from "zod";
import {
  getCategories,
  getOrder,
  getProductById,
  getProducts,
  getProductStock,
} from "./api";
import { callApi } from "./step-errors";
import { returnFlow } from "./workflows/return-flow";

async function searchProductsStep({
  query,
  category,
}: {
  query?: string;
  category?: string;
}) {
  "use step";
  const { data, error } = await callApi(() =>
    getProducts({ search: query, category, limit: 100 }),
  );
  if (error !== undefined) return { error };
  return {
    count: data.length,
    products: data.map((p) => ({
      id: p.id,
      name: p.name,
      image: p.images[0],
      price: p.price,
      currency: p.currency,
      category: p.category,
    })),
  };
}

async function getAllCategoriesStep() {
  "use step";
  const { data, error } = await callApi(getCategories);
  if (error !== undefined) return { error };
  return { categories: data };
}

async function getProductDetailsStep({ productId }: { productId: string }) {
  "use step";
  const { data, error } = await callApi(() =>
    Promise.all([getProductById(productId), getProductStock(productId)]),
  );
  if (error !== undefined) return { error };
  const [product, stock] = data;
  return {
    id: product.id,
    name: product.name,
    description: product.description,
    price: product.price,
    currency: product.currency,
    category: product.category,
    images: product.images,
    tags: product.tags,
    stock: stock.stock,
    inStock: stock.inStock,
    lowStock: stock.lowStock,
  };
}

async function returnOrderStep({
  orderId,
  reason,
}: {
  orderId: string;
  reason: string;
}) {
  "use step";
  const { data: order, error } = await callApi(() => getOrder(orderId));
  if (error !== undefined) return { error };
  if (order.status !== "fulfilled") {
    return {
      error: `Order ${orderId} is ${order.status} and can't be returned.`,
    };
  }

  try {
    await start(returnFlow, [order.id, reason], {
      // Also covers this step running again right after a successful start.
      hook: { token: `return:${order.id}`, minRetention: "5 minutes" },
    });
    return { orderId, status: "filed" as const };
  } catch (err) {
    if (!HookConflictError.is(err)) throw err;
    const runId = err.conflictingRunId;
    // A failed return keeps its token until the retention ends.
    if (runId && (await getRun(runId).status) === "failed") {
      return {
        error: `The return for order ${orderId} failed. Please try again in a few minutes.`,
      };
    }
    return { orderId, status: "already-filed" as const };
  }
}

export const shoppingTools = {
  searchProducts: tool({
    description:
      "Search the store catalog by text, category or both. Without filters it returns the full catalog. Prices are in cents.",
    inputSchema: z.object({
      query: z
        .string()
        .optional()
        .describe("Text to search for, for example 'black hoodie'"),
      category: z
        .string()
        .optional()
        .describe("Category slug. Get valid slugs from getAllCategories first"),
    }),
    execute: searchProductsStep,
  }),
  getAllCategories: tool({
    description:
      "List the current store categories with their slug, name and product count.",
    inputSchema: z.object({}),
    execute: getAllCategoriesStep,
  }),
  getProductDetails: tool({
    description:
      "Get the description, price in cents, images, tags and live stock of one product.",
    inputSchema: z.object({
      productId: z.string().min(1).describe("Product ID or slug"),
    }),
    execute: getProductDetailsStep,
  }),
  returnOrder: tool({
    description:
      "Start the return of a complete order. The refund is processed in the background after this tool answers.",
    inputSchema: z.object({
      orderId: z.string().trim().min(1).describe("Order ID from the shopper"),
      reason: z
        .string()
        .trim()
        .min(3)
        .max(500)
        .describe("Why the shopper returns the order, in their own words"),
    }),
    execute: returnOrderStep,
  }),
};
