import { mergeProps } from "@base-ui/react/merge-props";
import { useRender } from "@base-ui/react/use-render";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "cn";

const badgeVariants = cva(
  "group/badge inline-flex h-6 w-fit shrink-0 items-center justify-center gap-1 overflow-hidden rounded-full border border-transparent px-2.5 py-0.5 text-xs font-medium whitespace-nowrap transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30 has-data-[icon=inline-end]:pr-2 has-data-[icon=inline-start]:pl-2 aria-invalid:border-destructive aria-invalid:ring-destructive/20 [&>svg]:pointer-events-none [&>svg]:size-3!",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground [a]:hover:bg-primary-hover",
        secondary:
          "border-border bg-secondary text-secondary-foreground [a]:hover:bg-border/60",
        destructive:
          "border-status-danger-border bg-status-danger text-status-danger-foreground [a]:hover:bg-status-danger/80",
        outline:
          "border-border bg-card text-foreground [a]:hover:bg-secondary",
        ghost: "hover:bg-secondary hover:text-foreground",
        link: "text-primary underline-offset-4 hover:underline",
        confirmed:
          "border-status-confirmed-border bg-status-confirmed text-status-confirmed-foreground",
        pending:
          "border-status-pending-border bg-status-pending text-status-pending-foreground",
        info: "border-status-info-border bg-status-info text-status-info-foreground",
        danger:
          "border-status-danger-border bg-status-danger text-status-danger-foreground",
        neutral:
          "border-status-neutral-border bg-status-neutral text-status-neutral-foreground",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

function Badge({
  className,
  variant = "default",
  render,
  ...props
}: useRender.ComponentProps<"span"> & VariantProps<typeof badgeVariants>) {
  return useRender({
    defaultTagName: "span",
    props: mergeProps<"span">(
      {
        className: cn(badgeVariants({ variant }), className),
      },
      props
    ),
    render,
    state: {
      slot: "badge",
      variant,
    },
  });
}

export { Badge, badgeVariants };
