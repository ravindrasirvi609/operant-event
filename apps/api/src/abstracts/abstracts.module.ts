import { Module } from '@nestjs/common';
import { FilesModule } from '../files/files.module';
import { AbstractContentService } from './abstract-content.service';
import { AbstractsController } from './abstracts.controller';
import { AbstractsService } from './abstracts.service';

@Module({
  imports: [FilesModule],
  controllers: [AbstractsController],
  providers: [AbstractsService, AbstractContentService],
  exports: [AbstractsService],
})
export class AbstractsModule {}
