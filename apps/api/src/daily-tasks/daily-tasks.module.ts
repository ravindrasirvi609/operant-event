import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { RateLimiterService } from '../common/rate-limit/rate-limiter.service';
import { NotificationsModule } from '../notifications/notifications.module';
import { ReviewersModule } from '../reviewers/reviewers.module';
import { DailyTasksController } from './daily-tasks.controller';

@Module({
  imports: [AuthModule, NotificationsModule, ReviewersModule],
  controllers: [DailyTasksController],
  providers: [RateLimiterService],
})
export class DailyTasksModule {}
