// The browser calls these same-origin Next.js API routes (app/api/predict,
// app/api/health), never the EC2 backend directly. Those routes run
// server-side and proxy to the backend, which avoids HTTPS -> HTTP
// mixed-content blocking (Vercel serves this site over HTTPS, but the EC2
// backend is plain HTTP).

export type TransactionType =
  | "CASH_IN"
  | "CASH_OUT"
  | "DEBIT"
  | "PAYMENT"
  | "TRANSFER";

export interface PredictRequest {
  type: TransactionType;
  amount: number;
  oldbalanceOrg: number;
  newbalanceOrig: number;
  oldbalanceDest: number;
  newbalanceDest: number;
}

export interface PredictResponse {
  fraud_probability: number;
  is_fraud_predicted: 0 | 1;
}

export interface HealthResponse {
  status: string;
  model_loaded: boolean;
}

// The proxy routes (app/api/predict, app/api/health) normalize backend
// errors into a simple `{ error: string }` shape, so the client no longer
// needs to understand raw FastAPI validation-error arrays.
export interface ApiErrorShape {
  error?: string;
}

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

async function parseErrorBody(res: Response): Promise<ApiErrorShape | null> {
  try {
    return (await res.json()) as ApiErrorShape;
  } catch {
    return null;
  }
}

export async function checkHealth(): Promise<HealthResponse> {
  const res = await fetch("/api/health", {
    method: "GET",
    cache: "no-store",
  });

  if (!res.ok) {
    throw new ApiError(`Health check failed (${res.status})`, res.status);
  }

  return res.json();
}

export async function predictTransaction(
  payload: PredictRequest
): Promise<PredictResponse> {
  let res: Response;

  try {
    res = await fetch("/api/predict", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
  } catch {
    throw new ApiError(
      "Could not reach the fraud detection API. It may be offline.",
      0
    );
  }

  if (!res.ok) {
    const body = await parseErrorBody(res);

    if (res.status === 422) {
      throw new ApiError(
        body?.error ?? "Invalid input. Please review the transaction details.",
        422
      );
    }

    if (res.status >= 500) {
      throw new ApiError(
        body?.error ??
          "The fraud detection service is currently unavailable. Please try again shortly.",
        res.status
      );
    }

    throw new ApiError(body?.error ?? `Request failed (${res.status})`, res.status);
  }

  return res.json();
}
