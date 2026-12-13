export function ProductCardSkeleton() {
  return (
    <div className="animate-pulse rounded-xl border border-zinc-200/80 bg-white overflow-hidden">
      <div className="aspect-[3/4] w-full bg-zinc-200/70" />
      <div className="p-4 space-y-2.5">
        <div className="h-3 w-1/3 rounded bg-zinc-200" />
        <div className="h-4 w-4/5 rounded bg-zinc-200" />
        <div className="h-4 w-1/2 rounded bg-zinc-200" />
      </div>
    </div>
  );
}

export function ProductGridSkeleton({ count = 8 }: { count?: number }) {
  return (
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 sm:gap-6">
      {Array.from({ length: count }).map((_, i) => (
        <ProductCardSkeleton key={i} />
      ))}
    </div>
  );
}
