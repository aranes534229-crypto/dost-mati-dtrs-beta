import Skeleton from "react-loading-skeleton";
import FilePreview from "../../../../../components/FilePreview";
import type { OutgoingDocumentFileState } from "../types/outgoing-document-file.state.type";

interface OutgoingDocumentFilePreviewProps {
  file: OutgoingDocumentFileState;
  fileName: string;
}

/**
 * Same pattern as the incoming module's DocumentFilePreview: a skeleton while
 * the blob loads, then FilePreview in one-page fit mode (capped at 70vh), so
 * the viewer stays compact next to the summary.
 */
export default function OutgoingDocumentFilePreview({
  file,
  fileName,
}: OutgoingDocumentFilePreviewProps) {
  return (
    <div className="min-w-0 self-start">
      {file.isLoading ? (
        // Incoming wraps this in a SkeletonTheme (SKELETON_BASE / SKELETON_HIGHLIGHT).
        // Add the same wrapper here if you want identical colors.
        <div role="status" aria-busy="true" aria-label="Loading document file">
          <Skeleton height={384} borderRadius={8} />
        </div>
      ) : (
        <FilePreview
          blob={file.blob}
          fileName={fileName}
          isLoading={false}
          isError={file.isError}
          onRetry={file.retry}
          maxHeightClassName="max-h-[70vh]"
        />
      )}
    </div>
  );
}
