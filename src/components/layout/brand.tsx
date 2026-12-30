import Image from "next/image";

export function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <span className="grid size-9 shrink-0 place-items-center brand-mark">
        <Image src="/asco-mark.png" width={24} height={27} alt="ASCO Trading" unoptimized />
      </span>
      {!compact && (
        <span className="brand-name text-lg font-semibold tracking-wide text-foreground">
          Asco<span className="text-foreground">Sys</span>
        </span>
      )}
    </div>
  );
}
