import { apiClient } from "../../../../../../lib/api-client";
import type { CreateDocumentTrackingTokenResponse } from "../types/create-document-tracking.types";

export const DocumentTrackingTokenCreationService = {
  async create(documentFileId: string): Promise<CreateDocumentTrackingTokenResponse> {
    const { data } = await apiClient.post<CreateDocumentTrackingTokenResponse>(
      "/document-tracking-token/tokens",
      { documentFileId },
    );

    return data;
  },
};
