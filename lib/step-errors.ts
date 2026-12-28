import { FatalError } from "workflow";
import { ApiRequestError } from "./api";

function isClientError(err: unknown): err is ApiRequestError {
  return (
    err instanceof ApiRequestError &&
    err.status >= 400 &&
    err.status < 500 &&
    // 401 and 403 mean that our API secret is wrong, not the model's input.
    err.status !== 401 &&
    err.status !== 403 &&
    err.status !== 408 &&
    err.status !== 429
  );
}

// 4xx goes back to the model as data. Anything else is thrown so the step retries.
export async function callApi<T>(
  fn: () => Promise<T>,
): Promise<{ data: T; error?: never } | { data?: never; error: string }> {
  try {
    return { data: await fn() };
  } catch (err) {
    if (isClientError(err)) return { error: err.message };
    throw err;
  }
}

export async function failFastOnClientError<T>(
  fn: () => Promise<T>,
): Promise<T> {
  try {
    return await fn();
  } catch (err) {
    if (isClientError(err)) throw new FatalError(err.message);
    throw err;
  }
}
