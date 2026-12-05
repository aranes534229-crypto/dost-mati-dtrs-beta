import type { LucideIcon } from "lucide-react";

export interface DetailRow {
  icon: LucideIcon;
  label: string;
  value: string;
}

export default function TrackingDetailsCard({ rows }: { rows: DetailRow[] }) {
  return (
    <dl className="divide-y divide-gray-100 rounded-2xl border border-gray-100 bg-white px-4 shadow-theme-xs sm:px-5">
      {rows.map(({ icon: Icon, label, value }) => (
        <div key={label} className="flex items-start gap-3 py-3.5">
          <Icon className="mt-0.5 h-4 w-4 shrink-0 text-gray-400" aria-hidden="true" />
          <div className="min-w-0">
            <dt className="text-theme-xs text-gray-500">{label}</dt>
            <dd className="mt-0.5 break-words text-theme-sm font-medium text-gray-800">
              {value}
            </dd>
          </div>
        </div>
      ))}
    </dl>
  );
}
