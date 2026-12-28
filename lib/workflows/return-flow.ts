import {
  createReturn,
  getOrder,
  notifyReturnInProcess,
  preauthorizeRefund,
} from "@/lib/api";
import { failFastOnClientError } from "@/lib/step-errors";
import type { OrderItem } from "@/lib/types";

async function loadOrder(orderId: string) {
  "use step";
  return failFastOnClientError(() => getOrder(orderId));
}

async function notifyCustomer(orderId: string) {
  "use step";
  await notifyReturnInProcess(orderId);
}

async function authorizeRefund(orderId: string) {
  "use step";
  return failFastOnClientError(() => preauthorizeRefund(orderId));
}

async function fileReturn(orderId: string, items: OrderItem[], reason: string) {
  "use step";
  return failFastOnClientError(() =>
    createReturn({
      orderId,
      items: items.map(({ productId, quantity }) => ({ productId, quantity })),
      reason,
    }),
  );
}

// Each step is saved when it completes, so a retry never repeats the ones before it.
export async function returnFlow(orderId: string, reason: string) {
  "use workflow";

  const order = await loadOrder(orderId);
  await notifyCustomer(orderId);
  await authorizeRefund(orderId);
  return fileReturn(orderId, order.items, reason);
}
