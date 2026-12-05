import { apiClient } from "../../../../../lib/api-client";
import type { PaginatedResponse } from "../../../../../type/paginated-response.type";
import { INCOMING_DOCUMENTS_ENDPOINT } from "../../service/incoming-document-service";
import type { IncomingDocumentStatusHistory } from "../../shared/types/incoming-document-status-history.types";
import type { IncomingDocumentTrackingResponse } from "../types/incoming-document-tracking.types";
import type {
  IncomingDocumentTrackingStatusHistory,
  IncomingDocumentTrackingStatusHistoryParams,
} from "../types/incoming-tracking-status-history-params.types";

export const IncomingDocumentTrackingService = {
  async getTracking(token: string): Promise<IncomingDocumentTrackingResponse> {
    const { data } = await apiClient.get<IncomingDocumentTrackingResponse>(
      `${INCOMING_DOCUMENTS_ENDPOINT}/${encodeURIComponent(token)}/tracking`,
    );

    return data;
  },



  async getStatusHistories(
    token: string,
    params: IncomingDocumentTrackingStatusHistoryParams,
  ): Promise<PaginatedResponse<IncomingDocumentTrackingStatusHistory>> {
    const { data } = await apiClient.get<
      PaginatedResponse<IncomingDocumentStatusHistory>
    >(
      `${INCOMING_DOCUMENTS_ENDPOINT}/${encodeURIComponent(token)}/tracking/status-histories`,
      {
        params,
      },
    );

    return data;
  },
};
