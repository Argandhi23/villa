import { cn } from "cn";

interface VillaLogoMarkProps {
  className?: string;
  /** Gunakan "badge" untuk lingkaran ikon khas navbar, "solid" untuk emblem penuh, atau "plain" untuk ikon langsung. */
  variant?: "plain" | "badge" | "solid";
  /** "duotone" memadukan rumah kayu Mahogany dengan riak telaga Hijau Asri pada permukaan terang; "mono" mengikuti currentColor. */
  tone?: "mono" | "duotone";
}

/**
 * Emblem arsitektural rumah villa/pondok ber-atap pelana modern dengan pintu lengkung hangat
 * dan riak tenang Telaga Sarangan — bersih tanpa gradien, terbaca jelas dari 16px hingga 48px.
 */
export function VillaLogoMark({
  className,
  variant = "plain",
  tone,
}: VillaLogoMarkProps) {
  const resolvedTone = tone ?? (variant === "badge" ? "duotone" : "mono");

  const svg = (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      aria-hidden="true"
      className={cn(
        variant === "plain" ? "size-7" : "size-[62%]",
        variant === "plain" ? className : undefined
      )}
    >
      {/* Atap pelana villa modern dengan tritisan tegas */}
      <path
        d="M5.5 19.5L20 7.5L34.5 19.5"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Jendela kecil di puncak atap pondok */}
      <circle cx="20" cy="14" r="1.5" fill="currentColor" />
      {/* Dinding dan garis teras pondok */}
      <path
        d="M10.5 15.75V28.25M29.5 15.75V28.25M7.5 28.25H32.5"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Pintu lengkung hangat di tengah fasad */}
      <path
        d="M16.5 28.25V22.5C16.5 20.57 18.07 19 20 19C21.93 19 23.5 20.57 23.5 22.5V28.25"
        stroke="currentColor"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Riak tenang Telaga Sarangan di bawah teras */}
      <path
        d="M8 33.2C11.5 31.5 15.5 31.5 20 33.2C24.5 34.9 28.5 34.9 32 33.2"
        stroke={
          resolvedTone === "duotone" ? "var(--accent-forest)" : "currentColor"
        }
        strokeOpacity={resolvedTone === "duotone" ? 1 : 0.8}
        strokeWidth="2.1"
        strokeLinecap="round"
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
      <VillaLogoMark
        variant={markVariant}
        tone={markVariant === "solid" ? "mono" : "duotone"}
        className={markSizeClass}
      />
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
