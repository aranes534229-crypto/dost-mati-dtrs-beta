import { Check } from "lucide-react";
import type { OutgoingDocumentStatus } from "../../list/types/outgoing-document.type";
import { WORKFLOW_STEPS } from "../constants";

interface OutgoingWorkflowStepperProps {
  status: OutgoingDocumentStatus;
}

type StepState = "done" | "current" | "upcoming";

const STATE_TEXT: Record<StepState, string> = {
  done: "Done",
  current: "Current step",
  upcoming: "Not started",
};

/**
 * Compact, read-only progress display (circle + label per step, joined by a
 * line). The only way to move forward is the banner's action button, so the
 * steps are intentionally not clickable. On phones only the current label is
 * shown; the others stay available to screen readers.
 */
export default function OutgoingWorkflowStepper({
  status,
}: OutgoingWorkflowStepperProps) {
  const currentIndex = WORKFLOW_STEPS.findIndex((step) => step.status === status);
  const lastIndex = WORKFLOW_STEPS.length - 1;

  const stateOf = (index: number): StepState => {
    if (index < currentIndex) return "done";
    if (index === currentIndex) return status === "completed" ? "done" : "current";
    return "upcoming";
  };

  return (
    <ol className="flex items-center">
      {WORKFLOW_STEPS.map((step, index) => {
        const state = stateOf(index);

        return (
          <li
            key={step.status}
            aria-current={state === "current" ? "step" : undefined}
            className={`flex items-center ${index < lastIndex ? "flex-1" : ""}`}
          >
            <span
              aria-hidden="true"
              className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 text-theme-xs font-semibold ${
                state === "done"
                  ? "border-primary bg-primary text-white"
                  : state === "current"
                    ? "border-primary bg-white text-primary dark:bg-gray-900 dark:text-secondary"
                    : "border-gray-200 bg-white text-gray-400 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-500"
              }`}
            >
              {state === "done" ? <Check className="h-3.5 w-3.5" /> : index + 1}
            </span>

            <span
              className={`ml-2 whitespace-nowrap text-theme-sm font-medium ${
                state === "upcoming"
                  ? "text-gray-500 dark:text-gray-400"
                  : "text-gray-800 dark:text-white/90"
              } ${state === "current" ? "" : "sr-only sm:not-sr-only"}`}
            >
              {step.label}
              <span className="sr-only"> — {STATE_TEXT[state]}</span>
            </span>

            {index < lastIndex && (
              <span
                aria-hidden="true"
                className={`mx-3 h-0.5 min-w-4 flex-1 rounded ${
                  index < currentIndex ? "bg-primary" : "bg-gray-200 dark:bg-gray-700"
                }`}
              />
            )}
          </li>
        );
      })}
    </ol>
  );
}
