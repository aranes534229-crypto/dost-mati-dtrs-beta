import { apiClient } from "../../../../lib/api-client";
import type { PaginatedResponse } from "../../../../type/paginated-response.type";
import type {
  FindIncomingDocumentActivitiesParams,
  IncomingDocumentActivity,
} from "../types/incoming-document-activity.types";

export async function findIncomingDocumentActivities(
  incomingDocumentId: string,
  params?: FindIncomingDocumentActivitiesParams,
): Promise<PaginatedResponse<IncomingDocumentActivity>> {
  const response = await apiClient.get(
    `/incoming-documents/${incomingDocumentId}/activities`,
    { params },
  );

  console.log("test:d ", response.data);

  return response.data;
}
