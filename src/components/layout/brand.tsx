import Image from "next/image";

export function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-white">
        <Image src="/asco-mark.png" width={24} height={27} alt="ASCO Trading" unoptimized />
      </span>
      {!compact && (
        <span className="text-lg font-semibold tracking-wide text-foreground">
          Asco<span className="text-[#40d528]">Sys</span>
        </span>
      )}
    </div>
  );
}
