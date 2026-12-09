export default function DashboardLoading() {
  return (
    <main
      aria-label="Loading dashboard data"
      className="mx-auto max-w-[1440px] animate-pulse px-5 py-7 sm:px-8 sm:py-9"
    >
      <div className="mb-7">
        <div className="h-3 w-32 rounded bg-[#e6e8ed]" />
        <div className="mt-3 h-8 w-44 rounded bg-[#e6e8ed]" />
        <div className="mt-2 h-4 w-72 max-w-full rounded bg-[#e6e8ed]" />
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
        {Array.from({ length: 10 }, (_, index) => (
          <div
            className="h-28 rounded-xl border border-[#e8eaf0] bg-white p-4"
            key={index}
          >
            <div className="h-3 w-24 rounded bg-[#eceef2]" />
            <div className="mt-4 h-7 w-16 rounded bg-[#eceef2]" />
          </div>
        ))}
      </div>
      <div className="mt-5 grid gap-5 xl:grid-cols-2">
        <div className="h-64 rounded-xl border border-[#e8eaf0] bg-white" />
        <div className="h-64 rounded-xl border border-[#e8eaf0] bg-white" />
      </div>
    </main>
  );
}
