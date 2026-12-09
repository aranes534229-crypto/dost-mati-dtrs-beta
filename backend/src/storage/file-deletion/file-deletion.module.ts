import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { StorageModule } from "../storage.module";
import { FileDeletionEntity } from "./entities/file-deletion.entity";
import { FileDeletionJobService } from "./file-deletion.service";
import { FileDeletionStore } from "./file-deletion.store";
import { FileDeletionCleanupService } from "./file-deletion-cleanup.service";

@Module({
  imports: [TypeOrmModule.forFeature([FileDeletionEntity]), StorageModule],
  providers: [FileDeletionStore, FileDeletionCleanupService, FileDeletionJobService],
  exports: [FileDeletionStore, FileDeletionJobService],
})
export class FileDeletionModule {}
