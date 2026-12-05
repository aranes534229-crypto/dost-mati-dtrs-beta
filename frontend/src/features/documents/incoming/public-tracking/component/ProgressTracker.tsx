import { Check } from "lucide-react";
import { PROGRESS_STEPS } from "../constant";

interface Props {
  step: number;
  finished: boolean;
}

type StepState = "done" | "current" | "upcoming";

function getState(index: number, step: number, finished: boolean): StepState {
  if (index < step) return "done";
  if (index === step) return finished ? "done" : "current";
  return "upcoming";
}

export default function ProgressTracker({ step, finished }: Props) {
  const accent = finished ? "success" : "secondary";

  const nodeCls: Record<StepState, string> = {
    done:
      accent === "success"
        ? "border-success bg-success text-white"
        : "border-secondary bg-secondary text-white",
    current: "border-secondary bg-white text-secondary ring-4 ring-secondary/15",
    upcoming: "border-gray-200 bg-white text-gray-300",
  };
  const lineReached = accent === "success" ? "bg-success" : "bg-secondary";

  return (
    <ol
      aria-label="Document progress"
      className="flex rounded-2xl border border-gray-100 bg-white px-2 py-5 shadow-theme-xs sm:px-4"
    >
      {PROGRESS_STEPS.map((label, i) => {
        const state = getState(i, step, finished);
        return (
          <li
            key={label}
            aria-current={state === "current" ? "step" : undefined}
            className="relative flex flex-1 flex-col items-center text-center"
          >
            {/* Connector from the previous node's center to this one's */}
            {i > 0 && (
              <span
                aria-hidden="true"
                className={`absolute right-1/2 top-3.5 h-0.5 w-full -translate-y-1/2 ${
                  state === "upcoming" ? "bg-gray-200" : lineReached
                }`}
              />
            )}

            <span
              className={`relative z-10 flex h-7 w-7 items-center justify-center rounded-full border-2 ${nodeCls[state]}`}
            >
              {state === "done" ? (
                <Check className="h-4 w-4" strokeWidth={3} aria-hidden="true" />
              ) : (
                <span className="h-2 w-2 rounded-full bg-current" />
              )}
            </span>

            <span
              className={`mt-2 text-[11px] leading-tight sm:text-theme-xs ${
                state === "upcoming"
                  ? "text-gray-400"
                  : state === "current"
                    ? "font-semibold text-gray-800"
                    : "font-medium text-gray-600"
              }`}
            >
              {label}
            </span>
            <span className="sr-only">
              {state === "done"
                ? " (done)"
                : state === "current"
                  ? " (current)"
                  : " (upcoming)"}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
