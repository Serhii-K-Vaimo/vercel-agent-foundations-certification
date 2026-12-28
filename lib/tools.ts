import { tool } from "ai";
import { z } from "zod";
import {
  getCategories,
  getProductById,
  getProducts,
  getProductStock,
} from "./api";
import { callApi } from "./step-errors";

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
};
