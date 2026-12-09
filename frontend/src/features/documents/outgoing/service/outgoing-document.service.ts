import { apiClient } from "../../../../lib/api-client";
import type { PaginatedResponse } from "../../../../type/paginated-response.type";
import type { OutgoingDocumentDetailsResponse } from "../details-page/types/outgoing-document-details.types";
import type { UpdateOutgoingDocumentStatusPayload } from "../details-page/types/update-outgoing-document-status.types";
import type {
  FindOutgoingDocumentsParams,
  OutgoingDocumentResponse,
} from "../list/types/outgoing-document.type";

const OUTGOING_DOCUMENTS_ENDPOINT = "/outgoing-documents";

export const outgoingDocumentService = {
  async findAll(
    params: FindOutgoingDocumentsParams,
  ): Promise<PaginatedResponse<OutgoingDocumentResponse>> {
    const { data } = await apiClient.get<PaginatedResponse<OutgoingDocumentResponse>>(
      `${OUTGOING_DOCUMENTS_ENDPOINT}`,
      {
        params,
      },
    );

    return data;
  },

  async findOne(id: string): Promise<OutgoingDocumentDetailsResponse> {
    const { data } = await apiClient.get<OutgoingDocumentDetailsResponse>(
      `${OUTGOING_DOCUMENTS_ENDPOINT}/${encodeURIComponent(id)}`,
    );

    return data;
  },

  async getFile(id: string, signal?: AbortSignal): Promise<Blob> {
    const response = await apiClient.get<Blob>(
      `${OUTGOING_DOCUMENTS_ENDPOINT}/${id}/file`,
      {
        responseType: "blob",
        signal,
      },
    );

    return response.data;
  },

  async updateStatus(
    id: string,
    payload: UpdateOutgoingDocumentStatusPayload,
  ): Promise<void> {
    await apiClient.patch(
      `${OUTGOING_DOCUMENTS_ENDPOINT}/${encodeURIComponent(id)}/status`,
      payload,
    );
  },

  async archive(id: string): Promise<void> {
    await apiClient.patch(`${OUTGOING_DOCUMENTS_ENDPOINT}/${id}/archive`);
  },
};
