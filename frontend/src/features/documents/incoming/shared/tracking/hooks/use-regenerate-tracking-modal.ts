import { useCallback, useMemo, useRef, useState } from "react";
import { buildTrackingUrl } from "../../../../../../lib/tracking-url";
import { useCreateDocumentTrackingToken } from "./api/use-create-document-tracking-token";

/**
 * Regenerate-tracking-link modal. The page mounts the modal only while
 * `isOpen`. The request is fired from `open()` (not an effect) so exactly one
 * token is created per click, even under StrictMode.
 *
 * `documentFileId` is optional: lists can omit it and pass the id to `open()`.
 */
export function useRegenerateTrackingModal(documentFileId?: string) {
  const [isOpen, setIsOpen] = useState(false);
  const targetIdRef = useRef<string | undefined>(documentFileId);
  const { mutate, reset, isPending, isError, data } = useCreateDocumentTrackingToken();

  const generate = useCallback(() => {
    const id = targetIdRef.current ?? documentFileId;
    if (!id) return;
    mutate(id);
  }, [documentFileId, mutate]);

  const open = useCallback(
    (idOverride?: string) => {
      const id = idOverride ?? documentFileId;
      if (!id) return;
      targetIdRef.current = id;
      setIsOpen(true);
      mutate(id);
    },
    [documentFileId, mutate],
  );

  // Drop the token on close: the server only keeps its hash.
  const close = useCallback(() => {
    setIsOpen(false);
    targetIdRef.current = documentFileId;
    reset();
  }, [documentFileId, reset]);

  const trackingUrl = useMemo(
    () => (data?.token ? buildTrackingUrl(data.token) : null),
    [data?.token],
  );

  return { isOpen, open, close, generate, isPending, isError, trackingUrl };
}
