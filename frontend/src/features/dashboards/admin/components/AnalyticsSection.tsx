// components/admin/AnalyticsSection.tsx
// Single Overview card: status donut on the left, Document Flow + Upload Queue
// on the right. The Divisions view and the separate Uploads tab are gone.
import type { ApexOptions } from "apexcharts";
import Chart from "react-apexcharts";

// ── Mock data (replace with real data from your API) ──────────────────────────
const statusData = [
  { label: "Completed", count: 830, color: "var(--color-success)" },
  { label: "On-Going", count: 300, color: "var(--color-secondary)" },
  { label: "Pending", count: 120, color: "var(--color-warning)" },
];
const statusTotal = statusData.reduce((a, d) => a + d.count, 0);

const flow = [
  { label: "Incoming", value: 800, color: "text-secondary", bg: "bg-secondary/10" },
  {
    label: "Outgoing",
    value: 450,
    color: "text-primary dark:text-secondary",
    bg: "bg-primary/10",
  },
];

const queueStats = [
  {
    label: "Pending Extraction",
    value: 20,
    sub: "awaiting processing",
    color: "text-warning",
    bg: "bg-warning/10",
  },
  {
    label: "Routed Today",
    value: 50,
    sub: "sent to recipients",
    color: "text-success",
    bg: "bg-success/10",
  },
];

function UploadIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
      strokeWidth={1.8}
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M12 16V4m0 0L7 9m5-5l5 5M5 20h14"
      />
    </svg>
  );
}

function RouteIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
      strokeWidth={1.8}
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
      />
    </svg>
  );
}

// ── Overview: donut + Document Flow + Upload Queue ───────────────────────────────────
export function StatusOverviewCard() {
  const series = statusData.map((d) => d.count);
  const colors = statusData.map((d) => d.color);
  const labels = statusData.map((d) => d.label);

  const options: ApexOptions = {
    chart: {
      fontFamily: "Outfit, sans-serif",
      type: "donut",
      height: 240,
      toolbar: { show: false },
    },
    colors,
    labels,
    legend: { show: false },
    dataLabels: { enabled: false },
    stroke: { width: 0 },
    plotOptions: {
      pie: {
        donut: {
          size: "72%",
          labels: {
            show: true,
            total: {
              show: true,
              label: "Total",
              fontSize: "13px",
              fontWeight: 500,
              color: "var(--color-gray-400)",
              formatter: () => `${statusTotal.toLocaleString()}`,
            },
            value: {
              show: true,
              fontSize: "24px",
              fontWeight: 700,
              color: "var(--color-text)",
              offsetY: 4,
            },
          },
        },
      },
    },
    tooltip: { y: { formatter: (val) => `${val} documents` } },
  };

  return (
    <section className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/[0.03] sm:p-6">
      <div className="mb-5">
        <h3 className="text-lg font-semibold text-gray-800 dark:text-white/90">
          Status Overview
        </h3>
        <p className="mt-1 text-gray-500 text-theme-sm dark:text-gray-400">
          Documents by status, flow and upload queue
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Donut + legend */}
        <div>
          <div className="flex items-center justify-center">
            <Chart
              options={options}
              series={series}
              type="donut"
              height={240}
              width="100%"
            />
          </div>
          <div className="mt-4 space-y-2.5 border-t border-gray-100 pt-4 dark:border-white/[0.05]">
            {statusData.map((d) => (
              <div key={d.label} className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <span
                    className="block h-3 w-3 flex-shrink-0 rounded-full"
                    style={{ backgroundColor: d.color }}
                  />
                  <span className="text-theme-sm text-gray-600 dark:text-gray-300">
                    {d.label}
                  </span>
                </div>
                <span className="text-theme-sm font-semibold text-gray-800 dark:text-white/90">
                  {d.count}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Incoming / Outgoing */}
        <div className="flex flex-col gap-3">
          <div className="flex flex-1 flex-col gap-2">
            <p className="text-theme-xs font-medium uppercase tracking-wide text-gray-400 dark:text-gray-500">
              Document Flow
            </p>
            {flow.map((f) => (
              <div
                key={f.label}
                className="flex flex-1 items-center gap-4 rounded-xl border border-gray-100 bg-gray-50 px-4 py-3 dark:border-white/[0.05] dark:bg-white/[0.03]"
              >
                <div
                  className={`flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl ${f.bg}`}
                >
                  {f.label === "Incoming" ? (
                    <svg
                      className={`size-5 ${f.color}`}
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                      strokeWidth={1.8}
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M12 8v8m0-8l-4 4m4-4l4 4M5 20h14"
                      />
                    </svg>
                  ) : (
                    <svg
                      className={`size-5 ${f.color}`}
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                      strokeWidth={1.8}
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M12 16V8m0 8l-4-4m4 4l4-4M5 4h14"
                      />
                    </svg>
                  )}
                </div>
                <div className="flex-1">
                  <p className="text-theme-xs font-medium uppercase tracking-wide text-gray-400 dark:text-gray-500">
                    {f.label}
                  </p>
                  <p className={`text-2xl font-bold leading-tight ${f.color}`}>
                    {f.value}
                  </p>
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-1 flex-col gap-2">
            <p className="text-theme-xs font-medium uppercase tracking-wide text-gray-400 dark:text-gray-500">
              Upload Queue
            </p>
            {queueStats.map((s) => (
              <div
                key={s.label}
                className="flex flex-1 items-center gap-4 rounded-xl border border-gray-100 bg-gray-50 px-4 py-3 dark:border-white/[0.05] dark:bg-white/[0.03]"
              >
                <div
                  className={`flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl ${s.bg}`}
                >
                  {s.label === "Pending Extraction" ? (
                    <UploadIcon className={`size-5 ${s.color}`} />
                  ) : (
                    <RouteIcon className={`size-5 ${s.color}`} />
                  )}
                </div>
                <div className="flex-1">
                  <p className="text-theme-xs font-medium uppercase tracking-wide text-gray-400 dark:text-gray-500">
                    {s.label}
                  </p>
                  <p className={`text-2xl font-bold leading-tight ${s.color}`}>
                    {s.value}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
