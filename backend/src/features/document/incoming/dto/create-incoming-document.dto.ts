import { Transform } from "class-transformer";
import {
  IsBoolean,
  IsDateString,
  IsOptional,
  IsString,
  MaxLength,
} from "class-validator";

export class CreateIncomingDocumentDto {
  @IsString()
  @MaxLength(500)
  subject!: string;

  @IsString()
  @MaxLength(255)
  document_from!: string;

  @IsString()
  @MaxLength(255)
  recipient!: string;

  @IsDateString()
  date_received!: string;

  @IsString()
  summary!: string;

  @IsOptional()
  @Transform(({ value }) => value === true || value === "true")
  @IsBoolean()
  force = false;
}
