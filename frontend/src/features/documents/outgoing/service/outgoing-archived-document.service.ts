import { apiClient } from "../../../../lib/api-client";
import type {
  ArchivedOutgoingDocumentsResponse,
  FindArchivedOutgoingDocumentsParams,
} from "../archived/types/outgoing-archived-document.type";

const ARCHIVED_OUTGOING_ROUTE = "/outgoing-archived";

export const OutgoingArchivedDocumentService = {
  async findAll(
    params: FindArchivedOutgoingDocumentsParams,
  ): Promise<ArchivedOutgoingDocumentsResponse> {
    const response = await apiClient.get<ArchivedOutgoingDocumentsResponse>(
      `${ARCHIVED_OUTGOING_ROUTE}/archived`,
      { params },
    );

    return response.data;
  },

  async restore(id: string): Promise<void> {
    await apiClient.patch(`${ARCHIVED_OUTGOING_ROUTE}/${id}/restore`);
  },

  async delete(id: string): Promise<void> {
    await apiClient.delete(`${ARCHIVED_OUTGOING_ROUTE}/${id}`);
  },
};
