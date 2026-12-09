import { ArrowLeft, Pencil } from "lucide-react";
import { Link } from "react-router";
import StatusBadge, {
  INCOMING_STATUS_BADGE,
} from "../../../../../components/ui/badge/StatusBadge";
import KebabMenu, {
  type KebabAction,
} from "../../../../../components/ui/kebab-menu/KebabMenu";
import { STATUS_LABEL } from "../../shared/hooks/use-change-status-modal";
import type { IncomingDocumentStatus } from "../../types/incoming-document.type";
import { BACK_PATH } from "../constant";

interface DetailsPageHeaderProps {
  trackingNo: string;
  subject: string;
  status: IncomingDocumentStatus;
  backPath?: string;
  /**
   * When provided, the status badge becomes a button that calls this
   * (it opens the change-status modal). Omit it for a read-only badge.
   */
  onChangeStatus?: () => void;
  /** Kebab menu items. The kebab is hidden when this is empty. */
  actions?: KebabAction[];
}

export default function DetailsPageHeader({
  trackingNo,
  subject,
  status,
  backPath = BACK_PATH,
  onChangeStatus,
  actions = [],
}: DetailsPageHeaderProps) {
  const badge = <StatusBadge config={INCOMING_STATUS_BADGE[status]} />;

  return (
    <header className="shrink-0 space-y-1">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-theme-sm">
          <Link
            to={backPath}
            className="inline-flex items-center gap-1 rounded text-gray-500 transition-colors hover:text-gray-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/40 dark:text-gray-400 dark:hover:text-white/90"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Documents
          </Link>
          <span aria-hidden="true" className="text-gray-300 dark:text-gray-600">
            /
          </span>
          <span className="text-gray-500 dark:text-gray-400">Incoming</span>
          <span aria-hidden="true" className="text-gray-300 dark:text-gray-600">
            /
          </span>
          <span className="break-all font-medium text-primary dark:text-secondary">
            {trackingNo}
          </span>

          {onChangeStatus ? (
            // The status text is the control: badge + pencil icon, one button.
            // The negative margin grows the tap target without moving the layout.
            <button
              type="button"
              onClick={onChangeStatus}
              aria-haspopup="dialog"
              aria-label={`Change status. Current status: ${STATUS_LABEL[status]}`}
              title="Change status"
              className="group -m-1 inline-flex items-center gap-1.5 rounded-full p-1 transition hover:bg-gray-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-secondary/40 dark:hover:bg-white/5"
            >
              {badge}
              <Pencil
                className="h-3.5 w-3.5 text-gray-400 transition group-hover:text-gray-600 dark:text-gray-500 dark:group-hover:text-gray-300"
                aria-hidden="true"
              />
            </button>
          ) : (
            badge
          )}
        </div>

        {actions.length > 0 && (
          <KebabMenu actions={actions} title="Document actions" className="shrink-0" />
        )}
      </div>

      {/* Two lines max keeps the header's height predictable; the full text is in the tooltip. */}
      <h1
        title={subject}
        className="line-clamp-2 text-lg font-semibold leading-snug text-gray-800 wrap-break-word dark:text-white/90"
      >
        {subject}
      </h1>
    </header>
  );
}
