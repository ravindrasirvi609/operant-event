import { Module } from '@nestjs/common';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { BullModule } from '@nestjs/bullmq';
import type { Env } from '@operant-event/config';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { PrismaModule } from './common/prisma/prisma.module';
import { EnvModule, ENV } from './common/env/env.module';
import { AuditModule } from './common/audit/audit.module';
import { AuthModule } from './auth/auth.module';
import { OrganizationsModule } from './organizations/organizations.module';
import { RolesModule } from './roles/roles.module';
import { ConferencesModule } from './conferences/conferences.module';
import { ConferenceSettingsModule } from './conference-settings/conference-settings.module';
import { TracksModule } from './tracks/tracks.module';
import { FilesModule } from './files/files.module';
import { ConferenceFormFieldsModule } from './conference-form-fields/conference-form-fields.module';
import { AbstractsModule } from './abstracts/abstracts.module';
import { ReviewersModule } from './reviewers/reviewers.module';
import { DecisionsModule } from './decisions/decisions.module';
import { RegistrationsModule } from './registrations/registrations.module';
import { OrdersModule } from './orders/orders.module';
import { PaymentsModule } from './payments/payments.module';
import { InvoicesModule } from './invoices/invoices.module';
import { SessionsModule } from './sessions/sessions.module';
import { SpeakersModule } from './speakers/speakers.module';
import { PresentationsModule } from './presentations/presentations.module';
import { CheckinsModule } from './checkins/checkins.module';
import { AttendanceModule } from './attendance/attendance.module';
import { CertificatesModule } from './certificates/certificates.module';
import { SponsorsModule } from './sponsors/sponsors.module';
import { ExhibitorsModule } from './exhibitors/exhibitors.module';
import { NotificationsModule } from './notifications/notifications.module';
import { PublicEventsModule } from './public-events/public-events.module';
import { ReportsModule } from './reports/reports.module';
import { ExportsModule } from './exports/exports.module';
import { ImportsModule } from './imports/imports.module';
import { MyEventsModule } from './my-events/my-events.module';

@Module({
  imports: [
    EnvModule,
    PrismaModule,
    EventEmitterModule.forRoot(),
    BullModule.forRootAsync({
      inject: [ENV],
      useFactory: (env: Env) => ({
        // Options rather than a client: each queue then closes its own
        // connection when the app shuts down.
        connection: {
          url: env.REDIS_URL,
          maxRetriesPerRequest: null,
          lazyConnect: true,
        },
      }),
    }),
    AuditModule,
    AuthModule,
    OrganizationsModule,
    RolesModule,
    ConferencesModule,
    ConferenceSettingsModule,
    TracksModule,
    FilesModule,
    ConferenceFormFieldsModule,
    AbstractsModule,
    ReviewersModule,
    DecisionsModule,
    RegistrationsModule,
    OrdersModule,
    PaymentsModule,
    InvoicesModule,
    SessionsModule,
    SpeakersModule,
    PresentationsModule,
    CheckinsModule,
    AttendanceModule,
    CertificatesModule,
    SponsorsModule,
    ExhibitorsModule,
    NotificationsModule,
    PublicEventsModule,
    ReportsModule,
    ExportsModule,
    ImportsModule,
    MyEventsModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
