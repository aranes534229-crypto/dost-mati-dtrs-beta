import { apiClient } from "../../../../lib/api-client";
import type { PaginatedResponse } from "../../../../type/paginated-response.type";
import type {
  ArchivedIncomingDocumentResponse,
  FindArchivedIncomingDocumentsParams,
} from "../archived/types/archived-incoming-document.types";

const ARCHIVED_INCOMING_ROUTE = "/incoming-archived";

export const ArchivedIncomingDocumentService = {
  async findAll(
    params: FindArchivedIncomingDocumentsParams,
  ): Promise<PaginatedResponse<ArchivedIncomingDocumentResponse>> {
    const { data } = await apiClient.get<
      PaginatedResponse<ArchivedIncomingDocumentResponse>
    >(`${ARCHIVED_INCOMING_ROUTE}/archived`, {
      params,
    });

    return data;
  },
};
