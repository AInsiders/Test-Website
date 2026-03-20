export default function Loading() {
  return (
    <div className="min-h-screen bg-ink-950 px-4 py-10 md:px-8">
      <div className="mx-auto max-w-[1600px] space-y-6 animate-pulse">
        <div className="h-10 w-64 rounded-lg bg-white/[0.06]" />
        <div className="h-5 max-w-xl rounded bg-white/[0.04]" />
        <div className="h-14 w-full max-w-md rounded-xl bg-white/[0.06]" />
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-[360px] rounded-2xl bg-white/[0.05]" />
          ))}
        </div>
      </div>
    </div>
  );
}
