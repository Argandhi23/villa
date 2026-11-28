import { Skeleton } from "@/components/ui/skeleton";

export default function PublicHomeLoading() {
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-10 px-5 py-12 sm:px-8">
      <div className="flex flex-col gap-4">
        <Skeleton className="h-12 w-72 sm:w-96" />
        <Skeleton className="h-6 w-full max-w-xl" />
        <Skeleton className="h-5 w-80" />
      </div>

      <Skeleton className="aspect-4/3 w-full rounded-lg sm:aspect-16/9" />
      <Skeleton className="h-28 w-full rounded-lg" />
    </main>
  );
}
