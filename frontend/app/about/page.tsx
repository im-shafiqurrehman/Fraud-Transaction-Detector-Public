import { ExternalLink } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";

// This is a Server Component, so it's safe to read the server env vars
// directly. This produces a plain <a> link (browser navigation) to the
// backend's Swagger docs, not a fetch call — so it isn't subject to
// HTTPS -> HTTP mixed-content blocking the way the predict/health calls are.
const BACKEND_URL =
  process.env.API_URL ??
  process.env.NEXT_PUBLIC_API_BASE_URL ??
  "http://34.236.46.109";

const metrics = [
  { label: "Recall", value: "0.985" },
  { label: "ROC-AUC", value: "0.9996" },
  { label: "F1 Score", value: "0.710" },
  { label: "Precision", value: "0.556" },
];

export default function AboutPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
      <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
        About this project
      </h1>
      <p className="mt-4 leading-relaxed text-muted-foreground">
        FraudGuard is an end-to-end machine learning system for detecting
        fraudulent financial transactions. An XGBoost model was trained on
        millions of transactions, tracked with MLflow, tested with an
        automated pytest suite, containerized with Docker, wired into a
        GitHub Actions CI/CD pipeline, and deployed on AWS EC2 &mdash; this
        frontend calls that live API.
      </p>

      <Card className="mt-8">
        <CardContent className="pt-6">
          <h2 className="mb-4 font-semibold">Model metrics</h2>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            {metrics.map((m) => (
              <div key={m.label} className="rounded-lg bg-muted p-4 text-center">
                <div className="text-xl font-bold text-primary">{m.value}</div>
                <div className="mt-1 text-xs text-muted-foreground">{m.label}</div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <a
        href={`${BACKEND_URL}/docs`}
        target="_blank"
        rel="noopener noreferrer"
        className="mt-8 inline-flex items-center gap-2 text-sm font-medium text-primary hover:underline"
      >
        View API documentation
        <ExternalLink className="h-4 w-4" />
      </a>
    </div>
  );
}
