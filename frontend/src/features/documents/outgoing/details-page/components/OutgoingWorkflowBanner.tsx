import { CheckCircle2 } from "lucide-react";
import type { OutgoingDocumentStatus } from "../../list/types/outgoing-document.type";
import { type OutgoingWorkflowTransition, WORKFLOW_STEPS } from "../constants";
import OutgoingWorkflowStepper from "./OutgoingWorkFlowStepper";

interface OutgoingWorkflowBannerProps {
  status: OutgoingDocumentStatus;
  /** Null when there is no action: completed, or archived. */
  transition: OutgoingWorkflowTransition | null;
  isArchived: boolean;
  onAction: () => void;
}

/** One compact strip: progress on the left, the single next action on the right. */
export default function OutgoingWorkflowBanner({
  status,
  transition,
  isArchived,
  onAction,
}: OutgoingWorkflowBannerProps) {
  const currentStep = WORKFLOW_STEPS.find((step) => step.status === status);

  return (
    <section
      aria-label="Workflow progress"
      className="shrink-0 rounded-2xl border border-gray-200 bg-white px-4 py-3 dark:border-gray-800 dark:bg-white/[0.03] sm:px-5"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
        <div className="min-w-0 flex-1 sm:max-w-xl">
          <OutgoingWorkflowStepper status={status} />
        </div>

        <div className="shrink-0">
          {transition ? (
            <button
              type="button"
              onClick={onAction}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2 text-theme-sm font-medium text-white shadow-theme-xs transition-colors hover:bg-primary/90 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/40 sm:w-auto"
            >
              <transition.icon className="h-4 w-4" aria-hidden="true" />
              {transition.actionLabel}
            </button>
          ) : status === "completed" ? (
            <p className="inline-flex items-center gap-2 text-theme-sm font-medium text-success-600 dark:text-success-500">
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              Workflow complete
            </p>
          ) : isArchived ? (
            <p className="text-theme-sm text-gray-500 dark:text-gray-400">
              Archived documents can&apos;t be moved through the workflow.
            </p>
          ) : null}
        </div>
      </div>

      {/* The description isn't shown (saves height) but is still announced when the status changes. */}
      <p role="status" className="sr-only">
        {currentStep?.description}
      </p>
    </section>
  );
}
