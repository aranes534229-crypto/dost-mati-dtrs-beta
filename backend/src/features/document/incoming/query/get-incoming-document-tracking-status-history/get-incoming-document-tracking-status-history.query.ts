import { FindIncomingDocumentTrackingStatusHistoriesQueryDto } from "../../dto/find-incoming-document-tracking-status-history-query.dto";

export class GetIncomingDocumentTrackingStatusHistoriesQuery {
  constructor(
    public readonly token: string,
    public readonly filters: FindIncomingDocumentTrackingStatusHistoriesQueryDto,
  ) {}
}
