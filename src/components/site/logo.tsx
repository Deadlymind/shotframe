import Link from "next/link";
import { cn } from "@/lib/utils";

/** A screenshot sitting on its backdrop: one filled sheet in front of an outlined one. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" className={cn("size-7 shrink-0", className)}>
      <rect width="32" height="32" rx="8" className="fill-brand" />
      <rect x="11.5" y="7.5" width="14" height="11" rx="2.5" fill="none" className="stroke-brand-foreground" strokeWidth="2" opacity="0.55" />
      <rect x="6.5" y="13" width="15" height="11.5" rx="2.5" className="fill-brand-foreground" />
      <circle cx="9.6" cy="16" r="1" className="fill-brand" />
      <circle cx="12.6" cy="16" r="1" className="fill-brand" opacity="0.55" />
    </svg>
  );
}

export function Logo({ className }: { className?: string }) {
  return (
    <Link translate="no" href="/" className={cn("flex items-center gap-2 font-heading text-[17px] font-semibold tracking-tight", className)}>
      <LogoMark />
      <span>
        Shot<span className="text-brand">Frame</span>
      </span>
    </Link>
  );
}
