export function ProbabilityGauge({ probability }: { probability: number }) {
  const pct = Math.round(probability * 1000) / 10;
  const isHigh = probability >= 0.5;

  return (
    <div className="w-full">
      <div className="mb-1.5 flex items-center justify-between text-sm">
        <span className="text-muted-foreground">Fraud probability</span>
        <span className="font-semibold">{pct}%</span>
      </div>
      <div className="h-2.5 w-full overflow-hidden rounded-full bg-muted">
        <div
          className="h-full rounded-full transition-all duration-700 ease-out"
          style={{
            width: `${pct}%`,
            backgroundColor: isHigh ? "var(--red)" : "var(--emerald)",
          }}
        />
      </div>
    </div>
  );
}
