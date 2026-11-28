import { Skeleton } from "@/components/ui/skeleton";

export default function GaleriLoading() {
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-8 px-5 py-12 sm:px-8">
      <div className="flex flex-col gap-3 border-b border-border pb-7">
        <Skeleton className="h-12 w-64" />
        <Skeleton className="h-5 w-full max-w-xl" />
      </div>

      <div className="flex gap-3">
        <Skeleton className="h-9 w-24" />
        <Skeleton className="h-9 w-28" />
        <Skeleton className="h-9 w-28" />
      </div>

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
        <Skeleton className="aspect-4/3 w-full rounded-lg" />
        <Skeleton className="aspect-4/3 w-full rounded-lg" />
        <Skeleton className="aspect-4/3 w-full rounded-lg" />
      </div>
    </main>
  );
}
