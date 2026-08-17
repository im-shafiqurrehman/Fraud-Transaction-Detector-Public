import { PredictForm } from "@/components/predict-form";

export default function PredictPage() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6">
      <div className="mb-8">
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
          Check a transaction
        </h1>
        <p className="mt-2 text-muted-foreground">
          Fill in the transaction details below and get an instant fraud
          verdict from the live model.
        </p>
      </div>

      <PredictForm />
    </div>
  );
}
