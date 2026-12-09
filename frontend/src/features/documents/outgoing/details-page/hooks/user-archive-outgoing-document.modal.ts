import { useCallback, useState } from "react";
import { useNavigate } from "react-router";
import { toast } from "sonner";
import { getApiErrorMessage } from "../../../../../lib/api-error";
import { OUTGOING_LIST_PATH } from "../constants";
import { useArchiveOutgoingDocument } from "./api/user-archive-outgoing-document";

const ARCHIVE_FALLBACK_MESSAGE = "Couldn't archive the document. Try again.";

interface UseArchiveOutgoingDocumentModalArgs {
  id: string;
  trackingNo?: string;
}

export function useArchiveOutgoingDocumentModal({
  id,
  trackingNo,
}: UseArchiveOutgoingDocumentModalArgs) {
  const navigate = useNavigate();
  const [isOpen, setIsOpen] = useState(false);

  const { mutate, reset, isPending, isError, error } = useArchiveOutgoingDocument();

  const open = useCallback(() => {
    reset(); // drop any error left over from a previous attempt
    setIsOpen(true);
  }, [reset]);

  // Can't be dismissed mid-request, so the user can't lose track of it.
  const close = useCallback(() => {
    if (!isPending) setIsOpen(false);
  }, [isPending]);

  const confirm = useCallback(() => {
    if (!id || isPending) return;

    mutate(id, {
      onSuccess: () => {
        setIsOpen(false);
        toast.success(`${trackingNo ?? "Document"} has been archived.`);
        // The document no longer belongs on this page once archived.
        navigate(OUTGOING_LIST_PATH);
      },
      // On error the modal stays open and shows `errorMessage`.
    });
  }, [id, isPending, mutate, navigate, trackingNo]);

  return {
    isOpen,
    open,
    close,
    confirm,
    isPending,
    errorMessage: isError ? getApiErrorMessage(error, ARCHIVE_FALLBACK_MESSAGE) : null,
  };
}
