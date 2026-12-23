import type { LucideIcon } from "lucide-react";

type MetricCardProps = {
  label: string;
  value: string;
  caption: string;
  icon: LucideIcon;
  tone: "violet" | "blue" | "green" | "amber";
};

const tones = {
  violet: "bg-[#f0efff] text-[#514ed5]",
  blue: "bg-[#edf5ff] text-[#3976c5]",
  green: "bg-[#eaf7f0] text-[#25865a]",
  amber: "bg-[#fff5e7] text-[#bd761e]",
};

export function MetricCard({
  label,
  value,
  caption,
  icon: Icon,
  tone,
}: MetricCardProps) {
  return (
    <article className="rounded-xl border border-[#e8eaf0] bg-white p-4 shadow-[0_1px_2px_rgba(27,31,53,0.02)] sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[13px] font-medium text-[#777d8a]">{label}</p>
          <p className="mt-3 text-[32px] font-bold leading-none tracking-[-0.04em] text-[#272a34] tabular-nums sm:text-[34px]">
            {value}
          </p>
        </div>
        <span className={`flex size-9 items-center justify-center rounded-lg ${tones[tone]}`}>
          <Icon size={18} strokeWidth={1.8} />
        </span>
      </div>
      <p className="mt-3.5 text-xs text-[#8b909b]">{caption}</p>
    </article>
  );
}
