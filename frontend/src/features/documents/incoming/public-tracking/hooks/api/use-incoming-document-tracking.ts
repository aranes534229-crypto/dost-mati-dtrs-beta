import { useQuery } from "@tanstack/react-query";
import { IncomingDocumentTrackingService } from "../../service/incoming-document-tracking.service";

export function useIncomingDocumentTracking(token: string) {
  return useQuery({
    queryKey: ["incoming-document-tracking", token],
    queryFn: () => IncomingDocumentTrackingService.getTracking(token),
    enabled: !!token,
    staleTime: 30 * 1000,
    retry: false,
  });
}
