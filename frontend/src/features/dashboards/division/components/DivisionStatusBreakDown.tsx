// components/division/DivisionStatusBreakdown.tsx
import type { ApexOptions } from "apexcharts";
import Chart from "react-apexcharts";

// Replace with real data from your API
const breakdown = [
  { label: "Pending", value: 36, color: "#f59e0b" },
  { label: "On-going", value: 82, color: "#0284c7" },
  { label: "Completed", value: 130, color: "#10b981" },
];

export default function DivisionStatusBreakdown() {
  const total = breakdown.reduce((sum, b) => sum + b.value, 0);

  const options: ApexOptions = {
    chart: { type: "donut", fontFamily: "Outfit, sans-serif" },
    labels: breakdown.map((b) => b.label),
    colors: breakdown.map((b) => b.color),
    legend: { show: false },
    dataLabels: { enabled: false },
    stroke: { width: 0 },
    plotOptions: {
      pie: {
        donut: {
          size: "72%",
          labels: {
            show: true,
            name: { fontSize: "12px", color: "#9ca3af" },
            value: { fontSize: "24px", fontWeight: 700, color: "#6b7280" },
            total: {
              show: true,
              label: "Assigned",
              fontSize: "12px",
              color: "#9ca3af",
              formatter: () => total.toLocaleString(),
            },
          },
        },
      },
    },
  };

  return (
    <div className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/[0.03] sm:p-6">
      <div className="mb-4">
        <h3 className="text-lg font-semibold text-gray-800 dark:text-white/90">
          Status Breakdown
        </h3>
        <p className="mt-1 text-gray-500 text-theme-sm dark:text-gray-400">
          Where your assigned documents stand
        </p>
      </div>

      <Chart
        options={options}
        series={breakdown.map((b) => b.value)}
        type="donut"
        height={240}
      />

      <div className="mt-4 space-y-3">
        {breakdown.map((b) => {
          const pct = total ? Math.round((b.value / total) * 100) : 0;
          return (
            <div key={b.label}>
              <div className="flex items-center justify-between mb-1">
                <div className="flex items-center gap-2">
                  <span
                    className="w-2.5 h-2.5 rounded-full"
                    style={{ backgroundColor: b.color }}
                  />
                  <span className="text-theme-sm text-gray-600 dark:text-gray-400">
                    {b.label}
                  </span>
                </div>
                <span className="text-theme-sm font-medium text-gray-800 dark:text-white/90">
                  {b.value.toLocaleString()} · {pct}%
                </span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-gray-100 dark:bg-white/[0.05]">
                <div
                  className="h-1.5 rounded-full"
                  style={{ width: `${pct}%`, backgroundColor: b.color }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
