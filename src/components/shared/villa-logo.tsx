import { cn } from "cn";

interface VillaLogoMarkProps {
  className?: string;
  /** Gunakan "badge" untuk lingkaran ikon khas navbar/floating button, atau "plain" untuk ikon langsung. */
  variant?: "plain" | "badge" | "solid";
}

/**
 * Monogram arsitektural minimalis "V" untuk Villa — memadukan garis atap pelana tropis
 * dan siluet huruf V bersih tanpa gradien atau efek dekoratif berlebihan.
 */
export function VillaLogoMark({
  className,
  variant = "plain",
}: VillaLogoMarkProps) {
  const svg = (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      aria-hidden="true"
      className={cn(
        variant === "plain" ? "size-7" : "size-[58%]",
        variant === "plain" ? className : undefined
      )}
    >
      {/* Garis atap pelana tropis tipis di rongga atas huruf V */}
      <path
        d="M13.5 14.5L20 8.5L26.5 14.5"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Siluet geometris huruf V dengan potongan ujung miring arsitektural */}
      <path
        d="M6.25 11.75H11.55L20 28.4L28.45 11.75H33.75L22.25 33.25H17.75L6.25 11.75Z"
        fill="currentColor"
      />
    </svg>
  );

  if (variant === "badge") {
    return (
      <span
        className={cn(
          "inline-flex size-10 shrink-0 items-center justify-center rounded-full border border-border bg-card text-primary transition-colors duration-150",
          className
        )}
      >
        {svg}
      </span>
    );
  }

  if (variant === "solid") {
    return (
      <span
        className={cn(
          "inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground transition-colors duration-150",
          className
        )}
      >
        {svg}
      </span>
    );
  }

  return svg;
}

interface VillaBrandLockupProps {
  name?: string;
  subtitle?: string;
  size?: "sm" | "md" | "lg";
  markVariant?: "plain" | "badge" | "solid";
  className?: string;
}

export function VillaBrandLockup({
  name = "Villa Pondok Rumi",
  subtitle,
  size = "md",
  markVariant = "badge",
  className,
}: VillaBrandLockupProps) {
  const markSizeClass =
    size === "lg"
      ? markVariant === "plain"
        ? "size-10"
        : "size-12"
      : size === "sm"
        ? markVariant === "plain"
          ? "size-6"
          : "size-8"
        : markVariant === "plain"
          ? "size-7"
          : "size-9";

  const titleClass =
    size === "lg"
      ? "font-sans text-3xl sm:text-4xl font-bold tracking-[-0.03em] leading-none"
      : size === "sm"
        ? "font-sans text-base font-bold tracking-[-0.02em] leading-none"
        : "font-sans text-xl font-bold tracking-[-0.025em] leading-none";

  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <VillaLogoMark variant={markVariant} className={markSizeClass} />
      <span className="flex min-w-0 flex-col">
        <span className={cn("truncate text-foreground", titleClass)}>
          {name}
        </span>
        {subtitle ? (
          <span className="mt-0.5 truncate text-xs font-normal text-muted-foreground">
            {subtitle}
          </span>
        ) : null}
      </span>
    </span>
  );
}
