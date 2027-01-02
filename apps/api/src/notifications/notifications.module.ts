import { Module } from '@nestjs/common';
import { NotificationsController } from './notifications.controller';
import { NotificationsService } from './notifications.service';
import { EmailTemplatesController } from './email-templates.controller';
import { EmailTemplatesService } from './email-templates.service';
import { TemplateRendererService } from './template-renderer.service';
import { EmailQueueService } from './email-queue.service';
import { NotificationEventsListener } from './notification-events.listener';
import { RemindersService } from './reminders.service';

@Module({
  controllers: [NotificationsController, EmailTemplatesController],
  providers: [
    NotificationsService,
    EmailTemplatesService,
    TemplateRendererService,
    EmailQueueService,
    NotificationEventsListener,
    RemindersService,
  ],
  exports: [NotificationsService, EmailTemplatesService, RemindersService],
})
export class NotificationsModule {}
