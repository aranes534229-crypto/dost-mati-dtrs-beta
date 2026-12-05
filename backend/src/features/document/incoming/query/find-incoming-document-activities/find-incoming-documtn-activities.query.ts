import { FindIncomingDocumentActivitiesQueryDto } from "../../dto/find-incoming-document-activities-query.dto";

export class FindIncomingDocumentActivitiesQuery {
  constructor(
    readonly incomingDocumentId: string,
    readonly filters: FindIncomingDocumentActivitiesQueryDto,
  ) {}
}
