"use client";

import * as React from "react";
import { Loader2, Sparkles, RotateCcw, ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, Label } from "@/components/ui/select";
import { Card, CardContent } from "@/components/ui/card";
import { ResultCard } from "@/components/result-card";
import {
  predictTransaction,
  ApiError,
  type PredictRequest,
  type PredictResponse,
  type TransactionType,
} from "@/lib/api";

const TRANSACTION_TYPES: TransactionType[] = [
  "CASH_IN",
  "CASH_OUT",
  "DEBIT",
  "PAYMENT",
  "TRANSFER",
];

const EXAMPLE_FRAUD: PredictRequest = {
  type: "TRANSFER",
  amount: 181.0,
  oldbalanceOrg: 181.0,
  newbalanceOrig: 0.0,
  oldbalanceDest: 0.0,
  newbalanceDest: 0.0,
};

const EMPTY_FORM: PredictRequest = {
  type: "PAYMENT",
  amount: 0,
  oldbalanceOrg: 0,
  newbalanceOrig: 0,
  oldbalanceDest: 0,
  newbalanceDest: 0,
};

const FIELD_LABELS: Record<keyof Omit<PredictRequest, "type">, string> = {
  amount: "Amount",
  oldbalanceOrg: "Sender balance (before)",
  newbalanceOrig: "Sender balance (after)",
  oldbalanceDest: "Receiver balance (before)",
  newbalanceDest: "Receiver balance (after)",
};

type NumericField = keyof typeof FIELD_LABELS;

export function PredictForm() {
  const [form, setForm] = React.useState<PredictRequest>(EMPTY_FORM);
  const [errors, setErrors] = React.useState<Partial<Record<NumericField, string>>>({});
  const [loading, setLoading] = React.useState(false);
  const [result, setResult] = React.useState<PredictResponse | null>(null);
  const [apiError, setApiError] = React.useState<string | null>(null);

  function updateNumeric(field: NumericField, value: string) {
    const num = value === "" ? NaN : Number(value);
    setForm((prev) => ({ ...prev, [field]: value === "" ? 0 : num }));
    setErrors((prev) => ({ ...prev, [field]: undefined }));
  }

  function validate(): boolean {
    const nextErrors: Partial<Record<NumericField, string>> = {};

    (Object.keys(FIELD_LABELS) as NumericField[]).forEach((field) => {
      const value = form[field];
      if (value === undefined || Number.isNaN(value)) {
        nextErrors[field] = "Required";
      } else if (value < 0) {
        nextErrors[field] = "Must be 0 or greater";
      }
    });

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setApiError(null);
    setResult(null);

    if (!validate()) return;

    setLoading(true);
    try {
      const res = await predictTransaction(form);
      setResult(res);
    } catch (err) {
      if (err instanceof ApiError) {
        setApiError(err.message);
      } else {
        setApiError("Something went wrong. Please try again.");
      }
    } finally {
      setLoading(false);
    }
  }

  function fillExample() {
    setForm(EXAMPLE_FRAUD);
    setErrors({});
    setResult(null);
    setApiError(null);
  }

  function reset() {
    setForm(EMPTY_FORM);
    setErrors({});
    setResult(null);
    setApiError(null);
  }

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card>
        <CardContent className="pt-6">
          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <Label htmlFor="type">Transaction Type</Label>
              <Select
                id="type"
                value={form.type}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    type: e.target.value as TransactionType,
                  }))
                }
              >
                {TRANSACTION_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </Select>
            </div>

            {(Object.keys(FIELD_LABELS) as NumericField[]).map((field) => (
              <div key={field}>
                <Label htmlFor={field}>{FIELD_LABELS[field]}</Label>
                <Input
                  id={field}
                  type="number"
                  step="any"
                  min={0}
                  value={form[field]}
                  onChange={(e) => updateNumeric(field, e.target.value)}
                  aria-invalid={!!errors[field]}
                />
                {errors[field] && (
                  <p className="mt-1 text-xs text-red">{errors[field]}</p>
                )}
              </div>
            ))}

            <div className="flex flex-wrap gap-2 pt-2">
              <Button type="submit" disabled={loading} className="flex-1 min-w-[160px]">
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Checking...
                  </>
                ) : (
                  <>
                    <ShieldAlert className="h-4 w-4" />
                    Check for Fraud
                  </>
                )}
              </Button>
              <Button type="button" variant="outline" onClick={fillExample}>
                <Sparkles className="h-4 w-4" />
                Try an example
              </Button>
              <Button type="button" variant="ghost" onClick={reset}>
                <RotateCcw className="h-4 w-4" />
                Reset
              </Button>
            </div>

            {apiError && (
              <div className="rounded-lg border border-red/30 bg-red/10 px-4 py-3 text-sm text-red">
                {apiError}
              </div>
            )}
          </form>
        </CardContent>
      </Card>

      <div>
        {result ? (
          <ResultCard result={result} />
        ) : (
          <Card className="flex h-full min-h-[300px] items-center justify-center border-dashed">
            <CardContent className="text-center text-sm text-muted-foreground">
              Fill in the transaction details and submit to see the fraud verdict here.
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
