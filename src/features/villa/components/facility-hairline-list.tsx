import { cn } from "cn";
import { FacilityIcon } from "@/features/villa/facility-icon";
import type { PublicVillaFacility } from "@/features/villa/types";

interface FacilityHairlineListProps {
  facilities: PublicVillaFacility[];
  columns?: 2 | 3;
  emptyMessage?: string;
}

export function FacilityHairlineList({
  facilities,
  columns = 3,
  emptyMessage = "Daftar fasilitas sedang diperbarui oleh pengelola.",
}: FacilityHairlineListProps) {
  if (facilities.length === 0) {
    return (
      <p className="border-t border-border py-6 text-sm leading-relaxed text-muted-foreground">
        {emptyMessage}
      </p>
    );
  }

  return (
    <ul
      className={cn(
        "grid grid-cols-1 border-t border-border sm:grid-cols-2",
        columns === 3 ? "lg:grid-cols-3" : "lg:grid-cols-2"
      )}
    >
      {facilities.map((facility) => (
        <li
          key={facility.id}
          className="flex items-start gap-4 border-b border-border py-6 sm:pr-8"
        >
          <FacilityIcon
            name={facility.icon_name}
            className="mt-0.5 size-5 shrink-0 text-primary"
          />
          <div className="flex min-w-0 flex-col gap-1">
            <h3 className="text-base leading-snug font-medium text-foreground">
              {facility.name}
            </h3>
            {facility.description ? (
              <p className="text-sm leading-relaxed text-muted-foreground">
                {facility.description}
              </p>
            ) : null}
          </div>
        </li>
      ))}
    </ul>
  );
}
