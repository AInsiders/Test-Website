export function SectionHeader({
  title,
  description,
  kicker,
}: {
  title: string;
  description: string;
  kicker?: string;
}) {
  return (
    <div className="mb-8 flex flex-col gap-2 border-b border-white/[0.08] pb-6">
      {kicker ? (
        <span className="w-fit rounded-full bg-accent/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.2em] text-accent">
          {kicker}
        </span>
      ) : null}
      <h2 className="text-2xl font-semibold tracking-tight text-white md:text-3xl">{title}</h2>
      <p className="max-w-3xl text-sm leading-relaxed text-muted md:text-base">{description}</p>
    </div>
  );
}
