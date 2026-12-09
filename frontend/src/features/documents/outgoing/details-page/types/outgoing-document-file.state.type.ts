export interface OutgoingDocumentFileState {
  blob: Blob | undefined;
  isLoading: boolean;
  isError: boolean;
  retry: () => void;
}
