import { tool } from "ai";
import { z } from "zod";
import {
  getBackOfficeReturns,
  getBackOfficeSales,
  getBackOfficeStock,
  getBackOfficeSupportTickets,
} from "./api";
import { appendMemory, runBash, saveDataset } from "./sandbox";
import { callApi } from "./step-errors";
import { shoppingTools } from "./tools";

const DATE_RANGE_NOTE =
  "Data covers about the last 180 days. The default range is the last 30 days. All dates are UTC.";
const TRUNCATED_NOTE =
  "If truncated is true, rows are probably missing: use a shorter date range, or say that the data is incomplete.";

const FILE_NOTE =
  "All rows are in the JSON file at `file`, as one array. `preview` has only the first rows.";

const PREVIEW_ROWS = 10;
const MAX_INLINE_ROWS = 50;

const isoDate = z.union([z.iso.date(), z.iso.datetime({ offset: true })]);

const dateRange = {
  from: isoDate
    .optional()
    .describe(
      "Start, inclusive: YYYY-MM-DD or ISO 8601 with a time zone. Default: 30 days before `to`",
    ),
  to: isoDate
    .optional()
    .describe(
      "End, inclusive: YYYY-MM-DD or ISO 8601 with a time zone. Default: now",
    ),
};

const rowLimit = z
  .number()
  .int()
  .min(1)
  .max(500)
  .default(500)
  .describe("Maximum number of rows. Keep the default for totals and rates");

const supportTicketsInput = z.object({
  ...dateRange,
  status: z.enum(["open", "pending", "resolved", "closed"]).optional(),
  priority: z.enum(["low", "normal", "high", "urgent"]).optional(),
  category: z
    .enum([
      "shipping",
      "returns",
      "product_quality",
      "sizing",
      "billing",
      "payment",
      "account",
      "other",
    ])
    .optional(),
  assignee: z
    .string()
    .trim()
    .min(1)
    .optional()
    .describe("Staff username, for example alex. Excludes unassigned tickets"),
  limit: rowLimit,
});

const returnsHistoryInput = z.object({
  ...dateRange,
  status: z.enum(["pending", "processing", "completed"]).optional(),
  decision: z
    .enum(["approved", "rejected", "needs_info"])
    .optional()
    .describe("Only completed returns have a decision"),
  limit: rowLimit,
});

const inventoryStockInput = z.object({
  productIds: z
    .array(z.string().trim().min(1))
    .optional()
    .describe("Product IDs from the catalog. Omit for all products"),
  lowStock: z
    .boolean()
    .optional()
    .describe("true: only products with 1 to 5 units. false: exclude them"),
  inStock: z
    .boolean()
    .optional()
    .describe("true: only products with stock. false: only sold-out products"),
  page: z.number().int().min(1).default(1),
  limit: z.number().int().min(1).max(200).default(200).describe("Page size"),
});

const salesAnalyticsInput = z.object({
  ...dateRange,
  productId: z
    .string()
    .trim()
    .min(1)
    .optional()
    .describe("One product ID from the catalog. Omit for all products"),
});

// The full rows go to the sandbox, so the agent computes from a file and not from the chat.
async function shareRows<T>(name: string, toolCallId: string, rows: T[]) {
  const id = toolCallId.replace(/\W/g, "").slice(-8);
  const file = await saveDataset(`${name}-${id}`, rows);
  if (file) return { file, preview: rows.slice(0, PREVIEW_ROWS) };
  if (rows.length <= MAX_INLINE_ROWS) {
    return {
      file,
      preview: rows,
      note: "The file could not be saved. The preview has all rows.",
    };
  }
  return {
    file,
    preview: rows.slice(0, PREVIEW_ROWS),
    note: "The file could not be saved, so totals from these rows are not available.",
  };
}

async function getSupportTicketsStep(
  input: z.output<typeof supportTicketsInput>,
  { toolCallId }: { toolCallId: string },
) {
  "use step";
  const { data: result, error } = await callApi(() =>
    getBackOfficeSupportTickets(input),
  );
  if (error !== undefined) return { error };
  const { count, from, to } = result.meta;
  return {
    count,
    range: { from, to },
    truncated: count === input.limit,
    ...(await shareRows("tickets", toolCallId, result.data)),
  };
}

async function getReturnsHistoryStep(
  input: z.output<typeof returnsHistoryInput>,
  { toolCallId }: { toolCallId: string },
) {
  "use step";
  const { data: result, error } = await callApi(() =>
    getBackOfficeReturns(input),
  );
  if (error !== undefined) return { error };
  const { count, from, to } = result.meta;
  // A callback URL can contain a token, and the agent does not need it.
  const rows = result.data.map(({ callback: _callback, ...row }) => row);
  return {
    count,
    range: { from, to },
    truncated: count === input.limit,
    ...(await shareRows("returns", toolCallId, rows)),
  };
}

async function getInventoryStockStep(
  input: z.output<typeof inventoryStockInput>,
  { toolCallId }: { toolCallId: string },
) {
  "use step";
  const { data: result, error } = await callApi(() =>
    getBackOfficeStock(input),
  );
  if (error !== undefined) return { error };
  return {
    count: result.data.length,
    pagination: result.meta.pagination,
    ...(await shareRows("stock", toolCallId, result.data)),
  };
}

async function getSalesAnalyticsStep(
  input: z.output<typeof salesAnalyticsInput>,
  { toolCallId }: { toolCallId: string },
) {
  "use step";
  const { data: result, error } = await callApi(() =>
    getBackOfficeSales(input),
  );
  if (error !== undefined) return { error };
  const { count, from, to, totals, currency } = result.meta;
  return {
    count,
    range: { from, to },
    totals,
    currency,
    ...(await shareRows("sales", toolCallId, result.data)),
  };
}

// Admin access is read-only, so returnOrder must stay out.
const { searchProducts, getAllCategories } = shoppingTools;

export const adminTools = {
  searchProducts,
  getAllCategories,
  getSupportTickets: tool({
    description: `List customer support tickets by creation date, with status, priority, category, assignee and related order or return. ${FILE_NOTE} ${DATE_RANGE_NOTE} ${TRUNCATED_NOTE}`,
    inputSchema: supportTicketsInput,
    execute: getSupportTicketsStep,
  }),
  getReturnsHistory: tool({
    description: `List customer returns by creation date, with items, reason, status, decision, refund amount and order summary. Money is in cents. ${FILE_NOTE} ${DATE_RANGE_NOTE} ${TRUNCATED_NOTE}`,
    inputSchema: returnsHistoryInput,
    execute: getReturnsHistoryStep,
  }),
  getInventoryStock: tool({
    description: `Get the current stock of each product, lowest stock first. There is no stock history. ${FILE_NOTE} If pagination.hasNextPage is true, get the next page too.`,
    inputSchema: inventoryStockInput,
    execute: getInventoryStockStep,
  }),
  getSalesAnalytics: tool({
    description: `Get units sold, order count and revenue for each product, bestsellers first. Money is in cents. totals.ordersCount counts an order once for each product in it, so it can be higher than the number of orders. ${FILE_NOTE} ${DATE_RANGE_NOTE}`,
    inputSchema: salesAnalyticsInput,
    execute: getSalesAnalyticsStep,
  }),
  bash: tool({
    description:
      "Run a bash command in an isolated Linux sandbox that has the data files. Use python3 with the standard library to read them and compute. There is no network and no access to the store. Print only the results you need: long output is cut.",
    inputSchema: z.object({
      command: z.string().min(1).describe("The bash command to run"),
    }),
    execute: runBash,
  }),
  saveMemory: tool({
    description:
      "Save one short note for all later conversations with store employees.",
    inputSchema: z.object({
      note: z
        .string()
        .trim()
        .min(3)
        .max(300)
        .describe("One fact or preference that is clear without this chat"),
    }),
    execute: appendMemory,
  }),
};
