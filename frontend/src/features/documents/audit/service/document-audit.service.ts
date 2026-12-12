import { apiClient } from "../../../../lib/api-client";
import type { PaginatedResponse } from "../../../../type/paginated-response.type";
import type { DocumentAudit } from "../types/document-audit.types";
import type { FindDocumentAuditsParams } from "../types/find-document-audits.types";

export const DocumentAuditService = {
  findAll: async (
    params: FindDocumentAuditsParams,
  ): Promise<PaginatedResponse<DocumentAudit>> => {
    const response = await apiClient.get<PaginatedResponse<DocumentAudit>>(
      "/document-audits",
      {
        params,
      },
    );

    return response.data;
  },
};
