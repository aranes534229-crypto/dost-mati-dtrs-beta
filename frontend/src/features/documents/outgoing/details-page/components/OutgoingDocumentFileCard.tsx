import Skeleton from "react-loading-skeleton";
import FilePreview from "../../../../../components/FilePreview";
import { PREVIEW_MAX_H } from "../layout";
import type { OutgoingDocumentFileState } from "../types/outgoing-document-file.state.type";

interface OutgoingDocumentFileCardProps {
  file: OutgoingDocumentFileState;
  fileName: string;
}

/**
 * The PDF area. The wrapper restores the grid placement FILE_AREA used to
 * carry. PREVIEW_MAX_H caps the PDF scroll area so toolbar + PDF stay within
 * the same cap as the details card.
 */
export default function OutgoingDocumentFileCard({
  file,
  fileName,
}: OutgoingDocumentFileCardProps) {
  return (
    <div className="min-w-0 self-start xl:col-start-1 xl:row-start-1">
      {file.isLoading ? (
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
          maxHeightClassName={PREVIEW_MAX_H}
        />
      )}
    </div>
  );
}
