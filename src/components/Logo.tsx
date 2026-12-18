import { cn } from "@/lib/utils";

interface LogoProps {
  className?: string;
}

export function Logo({ className }: LogoProps) {
  return (
    <div className={cn("flex items-center gap-2", className)} title="Diagro DB">
      <span className="text-md tracking-tight text-foreground">
        Diagro
      </span>
      <span className="bg-accent-soft text-accent flex h-8 w-8 items-center justify-center rounded-lg font-mono text-[11px] font-bold">
        DB
      </span>
    </div>
  );
}
