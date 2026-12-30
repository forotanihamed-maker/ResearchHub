import type { Command } from "../model";
export async function operatorRequest<T>(query: string, c?: Command): Promise<T | null> {
  const response = await fetch("/api/platform" + query, {
    cache: "no-store",
    signal: AbortSignal.timeout(30000),
    ...(c
      ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(c) }
      : {}),
  });
  if (!c && response.status === 401) return null;
  const result = await response.json().catch(() => null);
  if (!response.ok || !result) throw new Error(result?.error ?? "ارتباط با سامانه برقرار نشد.");
  return result;
}
