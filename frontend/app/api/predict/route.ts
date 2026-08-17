import type { PredictRequest, PredictResponse, TransactionType } from "@/lib/api";

// This route runs on the server, so it can call the HTTP EC2 backend
// directly. That sidesteps browser mixed-content blocking when the site is
// served over HTTPS (Vercel), and keeps the backend URL out of the client
// bundle.
//
// Configure the backend with the server-only `API_URL` env var.
// `NEXT_PUBLIC_API_BASE_URL` is accepted as a fallback for convenience
// (it's already set for the client build), and the known EC2 host is the
// last-resort default so the demo works out of the box.
const BACKEND_URL =
  process.env.API_URL ??
  process.env.NEXT_PUBLIC_API_BASE_URL ??
  "http://34.236.46.109";

// Don't let a slow/unreachable backend hang the request forever.
const TIMEOUT_MS = 15_000;

const TRANSACTION_TYPES: TransactionType[] = [
  "CASH_IN",
  "CASH_OUT",
  "DEBIT",
  "PAYMENT",
  "TRANSFER",
];

interface ValidationResult {
  errors: string[];
  data: PredictRequest | null;
}

function validate(body: Record<string, unknown>): ValidationResult {
  const errors: string[] = [];

  if (!TRANSACTION_TYPES.includes(body.type as TransactionType)) {
    errors.push(`type must be one of: ${TRANSACTION_TYPES.join(", ")}`);
  }

  const numericFields: (keyof Omit<PredictRequest, "type">)[] = [
    "amount",
    "oldbalanceOrg",
    "newbalanceOrig",
    "oldbalanceDest",
    "newbalanceDest",
  ];

  for (const field of numericFields) {
    const value = body[field];
    if (typeof value !== "number" || Number.isNaN(value)) {
      errors.push(`${field}: Required and must be a number`);
    } else if (value < 0) {
      errors.push(`${field}: Must be 0 or greater`);
    }
  }

  if (errors.length > 0) {
    return { errors, data: null };
  }

  return {
    errors: [],
    data: {
      type: body.type as TransactionType,
      amount: body.amount as number,
      oldbalanceOrg: body.oldbalanceOrg as number,
      newbalanceOrig: body.newbalanceOrig as number,
      oldbalanceDest: body.oldbalanceDest as number,
      newbalanceDest: body.newbalanceDest as number,
    },
  };
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid JSON in request body." }, { status: 400 });
  }

  // Re-validate server-side; never trust the client alone.
  const { errors, data } = validate((body ?? {}) as Record<string, unknown>);
  if (!data) {
    return Response.json({ error: errors[0] ?? "Invalid input." }, { status: 422 });
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), TIMEOUT_MS);

  try {
    const upstream = await fetch(`${BACKEND_URL}/predict`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
      signal: controller.signal,
      cache: "no-store",
    });

    if (!upstream.ok) {
      if (upstream.status === 422) {
        return Response.json(
          { error: "The fraud detection service rejected these values. Please review your inputs." },
          { status: 422 },
        );
      }
      return Response.json(
        { error: `Fraud detection service returned an error (${upstream.status}).` },
        { status: 502 },
      );
    }

    const result = (await upstream.json()) as Partial<PredictResponse>;
    if (
      typeof result.fraud_probability !== "number" ||
      (result.is_fraud_predicted !== 0 && result.is_fraud_predicted !== 1)
    ) {
      return Response.json(
        { error: "Unexpected response from the fraud detection service." },
        { status: 502 },
      );
    }

    return Response.json({
      fraud_probability: result.fraud_probability,
      is_fraud_predicted: result.is_fraud_predicted,
    });
  } catch (err) {
    const aborted = err instanceof Error && err.name === "AbortError";
    return Response.json(
      {
        error: aborted
          ? "The fraud detection service took too long to respond. Please try again."
          : "Could not reach the fraud detection API. It may be offline.",
      },
      { status: 502 },
    );
  } finally {
    clearTimeout(timeout);
  }
}
