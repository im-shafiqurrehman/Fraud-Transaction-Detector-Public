import type { HealthResponse } from "@/lib/api";

// Server-side proxy for the backend health check — same reasoning as
// app/api/predict/route.ts (avoids HTTPS -> HTTP mixed-content blocking).
const BACKEND_URL =
  process.env.API_URL ??
  process.env.NEXT_PUBLIC_API_BASE_URL ??
  "http://34.236.46.109";

const TIMEOUT_MS = 8_000;

export async function GET() {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), TIMEOUT_MS);

  try {
    const upstream = await fetch(`${BACKEND_URL}/health`, {
      method: "GET",
      signal: controller.signal,
      cache: "no-store",
    });

    if (!upstream.ok) {
      return Response.json(
        { error: `Health check failed (${upstream.status}).` },
        { status: 502 },
      );
    }

    const result = (await upstream.json()) as Partial<HealthResponse>;
    return Response.json({
      status: result.status ?? "unknown",
      model_loaded: Boolean(result.model_loaded),
    });
  } catch (err) {
    const aborted = err instanceof Error && err.name === "AbortError";
    return Response.json(
      {
        error: aborted
          ? "The fraud detection service took too long to respond."
          : "Could not reach the fraud detection API. It may be offline.",
      },
      { status: 502 },
    );
  } finally {
    clearTimeout(timeout);
  }
}
