import type { ApexOptions } from "apexcharts";
import { useState } from "react";
import Chart from "react-apexcharts";
import { Dropdown } from "../../../../components/ui/dropdown/Dropdown";
import { DropdownItem } from "../../../../components/ui/dropdown/DropdownItem";
import { MoreDotIcon } from "../../../../icons";

const days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

// Replace with real data from your API
const received = [9, 14, 7, 12, 5, 0, 0];
const completed = [6, 10, 9, 8, 11, 0, 0];

export default function DivisionDocumentFlow() {
  const [isOpen, setIsOpen] = useState(false);

  const options: ApexOptions = {
    legend: { show: false },
    colors: ["var(--color-primary)", "var(--color-success)"],
    chart: {
      fontFamily: "Outfit, sans-serif",
      height: 260,
      type: "bar",
      toolbar: { show: false },
    },
    plotOptions: {
      bar: { columnWidth: "45%", borderRadius: 5, borderRadiusApplication: "end" },
    },
    stroke: { show: true, width: 3, colors: ["transparent"] },
    dataLabels: { enabled: false },
    grid: {
      xaxis: { lines: { show: false } },
      yaxis: { lines: { show: true } },
      borderColor: "var(--color-gray-100)",
    },
    xaxis: {
      categories: days,
      axisBorder: { show: false },
      axisTicks: { show: false },
      labels: {
        style: { fontSize: "11px", colors: Array(7).fill("var(--color-gray-400)") },
      },
    },
    yaxis: {
      labels: { style: { fontSize: "11px", colors: ["var(--color-gray-400)"] } },
    },
    tooltip: { x: { show: true } },
  };

  const series = [
    { name: "Received", data: received },
    { name: "Completed", data: completed },
  ];

  return (
    <div className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/[0.03] sm:p-6">
      <div className="flex items-start justify-between mb-5">
        <div>
          <h3 className="text-lg font-semibold text-gray-800 dark:text-white/90">
            Weekly Document Flow
          </h3>
          <p className="mt-1 text-gray-500 text-theme-sm dark:text-gray-400">
            Received vs. completed documents this week
          </p>
        </div>
        <div className="relative inline-block">
          <button className="dropdown-toggle" onClick={() => setIsOpen((v) => !v)}>
            <MoreDotIcon className="text-gray-400 hover:text-gray-700 dark:hover:text-gray-300 size-6" />
          </button>
          <Dropdown isOpen={isOpen} onClose={() => setIsOpen(false)} className="w-40 p-2">
            <DropdownItem
              onItemClick={() => setIsOpen(false)}
              className="flex w-full font-normal text-left text-gray-500 rounded-lg hover:bg-gray-100 hover:text-gray-700 dark:text-gray-400 dark:hover:bg-white/5 dark:hover:text-gray-300"
            >
              Export CSV
            </DropdownItem>
            <DropdownItem
              onItemClick={() => setIsOpen(false)}
              className="flex w-full font-normal text-left text-gray-500 rounded-lg hover:bg-gray-100 hover:text-gray-700 dark:text-gray-400 dark:hover:bg-white/5 dark:hover:text-gray-300"
            >
              View Report
            </DropdownItem>
          </Dropdown>
        </div>
      </div>

      <div className="flex items-center gap-5 mb-3">
        {[
          { label: "Received", color: "var(--color-primary)" },
          { label: "Completed", color: "var(--color-success)" },
        ].map((l) => (
          <div key={l.label} className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-full" style={{ backgroundColor: l.color }} />
            <span className="text-theme-xs text-gray-500 dark:text-gray-400">
              {l.label}
            </span>
          </div>
        ))}
      </div>

      <div className="max-w-full overflow-x-auto custom-scrollbar">
        <div className="min-w-[500px] xl:min-w-full">
          <Chart options={options} series={series} type="bar" height={260} />
        </div>
      </div>
    </div>
  );
}
