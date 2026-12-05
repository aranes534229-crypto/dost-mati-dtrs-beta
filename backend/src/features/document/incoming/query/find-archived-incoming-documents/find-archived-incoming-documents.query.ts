import { FindArchivedIncomingDocumentsQueryDto } from "../../dto/find-archied-incoming-dcouments-query.dto";

export class FindArchivedIncomingDocumentsQuery {
  readonly filters: FindArchivedIncomingDocumentsQueryDto;

  constructor(filters: FindArchivedIncomingDocumentsQueryDto) {
    this.filters = filters;
  }
}
