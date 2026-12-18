import type { LucideIcon } from "lucide-react";

type StatCardProps = {
  label: string;
  value: string;
  detail?: string;
  icon?: LucideIcon;
  badgeText?: string;
  accent?: "green" | "cyan" | "amber" | "red";
  valueClassName?: string;
};

const accents = {
  green: "text-signal-green bg-signal-green/10",
  cyan: "text-signal-cyan bg-signal-cyan/10",
  amber: "text-signal-amber bg-signal-amber/10",
  red: "text-signal-red bg-signal-red/10",
};

export function StatCard({ label, value, detail, icon: Icon, badgeText, accent = "green", valueClassName = "text-white" }: StatCardProps) {
  return (
    <div className="min-w-0 rounded-lg border border-white/10 bg-white/[0.055] p-3 sm:p-4">
      <div className="flex items-center justify-between gap-4">
        <p className="text-sm text-white/60">{label}</p>
        {badgeText ? (
          <div className={`grid h-9 min-w-12 place-items-center rounded-md px-2 text-xs font-bold ${accents[accent]}`}>
            {badgeText}
          </div>
        ) : null}
        {Icon && !badgeText ? (
          <div className={`grid h-9 w-9 place-items-center rounded-md ${accents[accent]}`}>
            <Icon className="h-4 w-4" />
          </div>
        ) : null}
      </div>
      <p className={`mt-3 text-2xl font-semibold tracking-normal sm:text-3xl ${valueClassName}`}>{value}</p>
      {detail ? <p className="mt-1 text-xs leading-5 text-white/55 sm:text-sm">{detail}</p> : null}
    </div>
  );
}
