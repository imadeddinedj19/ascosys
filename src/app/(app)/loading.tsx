export default function Loading() {
  return (
    <div role="status" className="space-y-5">
      <span className="text-sm text-muted-foreground">Chargement…</span>
      <div aria-hidden="true" className="space-y-4 motion-safe:animate-pulse">
        <div className="h-7 w-2/5 rounded bg-surface-2" />
        <div className="rounded-lg border border-border bg-card p-5 space-y-5">
          {[80, 60, 90, 70].map(width => (
            <div key={width} className="h-4 rounded bg-surface-2" style={{ width: width + "%" }} />
          ))}
        </div>
      </div>
    </div>
  );
}
