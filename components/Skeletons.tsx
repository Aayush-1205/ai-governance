// Loading shapes that match the layout of the page they stand in for.
const Bone = ({ className }: { className: string }) => <div aria-hidden className={`animate-pulse rounded-md bg-muted ${className}`} />;

const Box = ({ children, className = "" }: { children: React.ReactNode; className?: string }) => (
  <div className={`rounded-xl border bg-card p-4 ${className}`}>{children}</div>
);

const Rows = ({ count, className = "h-8" }: { count: number; className?: string }) => (
  <div className="grid gap-2.5">
    {Array.from({ length: count }, (_, i) => (
      <Bone key={i} className={`w-full ${className}`} />
    ))}
  </div>
);

const Loading = ({ children, className = "grid gap-4" }: { children: React.ReactNode; className?: string }) => (
  <div role="status" className={className}>
    <span className="sr-only">Loading</span>
    {children}
  </div>
);

export function DashboardSkeleton() {
  return (
    <Loading>
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <Box key={i}>
            <Bone className="h-4 w-24" />
            <Bone className="mt-2 h-9 w-16" />
            <Bone className="mt-2 h-3 w-28" />
          </Box>
        ))}
      </div>
      {[0, 1].map((row) => (
        <div key={row} className="grid gap-4 xl:grid-cols-12">
          <Box className="xl:col-span-5">
            <Bone className="mb-3 h-5 w-40" />
            <Rows count={5} className="h-6" />
          </Box>
          <Box className="xl:col-span-7">
            <Bone className="mb-3 h-5 w-40" />
            <Rows count={5} className="h-6" />
          </Box>
        </div>
      ))}
      <Box>
        <Bone className="mb-3 h-9 w-full" />
        <Rows count={5} className="h-10" />
      </Box>
    </Loading>
  );
}

export function QueueSkeleton() {
  return (
    <Loading>
      <Box>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {Array.from({ length: 10 }, (_, i) => (
            <Bone key={i} className="h-9" />
          ))}
        </div>
      </Box>
      <Box>
        <Rows count={8} className="h-10" />
      </Box>
    </Loading>
  );
}

export function DetailSkeleton() {
  return (
    <Loading>
      <Bone className="h-20 w-2/3" />
      <div className="grid gap-4 lg:grid-cols-2">
        <Box>
          <Rows count={5} />
        </Box>
        <Box>
          <Rows count={8} />
        </Box>
      </div>
      <Box>
        <Rows count={4} className="h-10" />
      </Box>
    </Loading>
  );
}

export function AssessSkeleton() {
  return (
    <Loading>
      <Bone className="h-14 w-1/2" />
      <Bone className="h-10 w-full" />
      <Box>
        <Rows count={4} className="h-16" />
      </Box>
    </Loading>
  );
}
