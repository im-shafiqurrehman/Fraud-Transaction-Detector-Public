import { AlertTriangle, CheckCircle2 } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { ProbabilityGauge } from "@/components/probability-gauge";
import type { PredictResponse } from "@/lib/api";
import { cn } from "@/lib/utils";

export function ResultCard({ result }: { result: PredictResponse }) {
  const isFraud = result.is_fraud_predicted === 1;

  return (
    <Card
      className={cn(
        "border-2",
        isFraud ? "border-red/40 bg-red/5" : "border-emerald/40 bg-emerald/5"
      )}
    >
      <CardContent className="pt-6">
        <div className="mb-4 flex items-center gap-3">
          {isFraud ? (
            <AlertTriangle className="h-8 w-8 shrink-0 text-red" />
          ) : (
            <CheckCircle2 className="h-8 w-8 shrink-0 text-emerald" />
          )}
          <div>
            <h3
              className={cn(
                "text-xl font-semibold",
                isFraud ? "text-red" : "text-emerald"
              )}
            >
              {isFraud ? "Fraud Detected" : "Transaction looks safe"}
            </h3>
            <p className="text-sm text-muted-foreground">
              {isFraud
                ? "This transaction shows strong indicators of fraud."
                : "No significant fraud indicators found."}
            </p>
          </div>
        </div>

        <ProbabilityGauge probability={result.fraud_probability} />
      </CardContent>
    </Card>
  );
}
