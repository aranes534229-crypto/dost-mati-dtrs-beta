// Local icon: importing an icon named `Document` collides with the browser's

import { ArrowRightIcon } from "lucide-react";
import { useNavigate } from "react-router";
import { PlugInIcon } from "../../../../icons";

// global `Document` constructor and crashes if the import doesn't resolve.
function ValidationIcon({ className }: { className?: string }) {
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
        d="M9 12l2 2 4-4m5 2a9 9 0 11-18 0 9 9 0 0118 0z"
      />
    </svg>
  );
}

interface QuickAction {
  label: string;
  to: string;
  icon: React.ReactNode;
  variant: "primary" | "secondary";
}

export default function QuickActions() {
  const navigate = useNavigate();

  const actions: QuickAction[] = [
    {
      label: "Upload Documents",
      to: "/upload-direct",
      icon: <PlugInIcon className="size-4" />,
      variant: "primary",
    },
    {
      label: "Go to Validation",
      to: "/upload-queue",
      icon: <ValidationIcon className="size-4" />,
      variant: "secondary",
    },
    {
      label: "View Incoming",
      to: "/incoming",
      icon: <ArrowRightIcon className="size-4" />,
      variant: "secondary",
    },
  ];

  return (
    <div
      role="group"
      aria-label="Quick actions"
      className="flex flex-wrap items-center gap-2"
    >
      {actions.map((a) => (
        <button
          key={a.label}
          onClick={() => navigate(a.to)}
          className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-theme-sm font-medium transition-colors ${
            a.variant === "primary"
              ? "bg-primary text-white hover:bg-primary/90 dark:bg-secondary dark:hover:bg-secondary/90"
              : "border border-gray-200 bg-white text-gray-700 hover:border-primary/30 hover:bg-primary/[0.03] dark:border-white/[0.08] dark:bg-white/[0.03] dark:text-gray-300 dark:hover:bg-white/[0.06]"
          }`}
        >
          {a.icon}
          {a.label}
        </button>
      ))}
    </div>
  );
}
