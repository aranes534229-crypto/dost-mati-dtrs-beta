import { Body, Controller, HttpCode, HttpStatus, Post } from "@nestjs/common";
import { Roles } from "../../../../auth/authorization/decorator/roles.decorator";
import { Role } from "../../../../auth/authorization/enum/roles.enum";
import { DocumentTrackingTokenService } from "../service/document-tracking-token.service";

@Controller("document-tracking-token")
export class DocumentTrackingTokenControler {
  constructor(private readonly trackingTokenService: DocumentTrackingTokenService) {}

  @Post("tokens")
  @Roles(Role.SuperAdmin, Role.Admin, Role.ReceiverOfficer)
  @HttpCode(HttpStatus.CREATED)
  async create(
    @Body("documentFileId") documentFileId: string,
  ): Promise<{ token: string }> {
    const token = await this.trackingTokenService.regenerate(documentFileId);

    return { token };
  }
}
