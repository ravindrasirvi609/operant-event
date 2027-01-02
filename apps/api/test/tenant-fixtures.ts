import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import * as bcrypt from 'bcrypt';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import {
  AUTH_MAILER,
  type AuthMailer,
} from '../src/auth/auth-mailer.interface';
import { configureApp } from '../src/configure-app';
import { PrismaService } from '../src/common/prisma/prisma.service';

export const PASSWORD = 'isolation-password';
const DAY = 86_400_000;
const daysFromNow = (days: number) => new Date(Date.now() + days * DAY);

export interface Member {
  userId: string;
  membershipId: string;
  email: string;
  token: string;
}

export interface TestEvent {
  conferenceId: string;
  trackId: string;
  sessionId: string;
  speakerId: string;
  categoryId: string;
  registrationTypeId: string;
}

export interface Tenant extends TestEvent {
  organizationId: string;
  reviewerId: string;
  owner: Member;
  admin: Member;
  chair: Member;
}

/** One email the API tried to send; `arguments` are the mailer's own. */
export interface SentEmail {
  method: string;
  to: string;
  arguments: unknown[];
}

export class TestPlatform {
  /** Every account email sent so far. */
  readonly sent: SentEmail[];

  private constructor(
    readonly app: NestExpressApplication,
    readonly prisma: PrismaService,
    readonly roleIds: Record<string, string>,
    sent: SentEmail[],
  ) {
    this.sent = sent;
  }

  static async start(): Promise<TestPlatform> {
    const sent: SentEmail[] = [];
    const capture =
      (method: keyof AuthMailer) =>
      (recipient: { email: string }, ...rest: unknown[]) => {
        sent.push({ method, to: recipient.email, arguments: rest });
        return Promise.resolve();
      };
    const mailer: AuthMailer = {
      sendEmailVerification: capture('sendEmailVerification'),
      sendPasswordReset: capture('sendPasswordReset'),
      sendOrganizationInvitation: capture('sendOrganizationInvitation'),
      sendMembershipInvitation: capture('sendMembershipInvitation'),
      sendAccountDeletion: capture('sendAccountDeletion'),
    };
    const module = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(AUTH_MAILER)
      .useFactory({ factory: () => mailer })
      .compile();
    const app = module.createNestApplication<NestExpressApplication>({
      logger: false,
      rawBody: true, // As in main.ts: payment webhooks are signed over it.
    });
    configureApp(app);
    // One listening server: otherwise every parallel request starts its own.
    await app.listen(0);
    const prisma = app.get(PrismaService);
    return new TestPlatform(app, prisma, await builtInRoleIds(prisma), sent);
  }

  stop() {
    return this.app.close();
  }

  /** One API call, optionally as a user and within an organization. */
  call(
    method: 'get' | 'post' | 'put' | 'patch' | 'delete',
    path: string,
    options: { token?: string; organizationId?: string; body?: object } = {},
  ) {
    let call = request(this.app.getHttpServer())[method](`/api/v1${path}`);
    if (options.token) {
      call = call.set('authorization', `Bearer ${options.token}`);
    }
    if (options.organizationId) {
      call = call.set('x-organization-id', options.organizationId);
    }
    return options.body ? call.send(options.body) : call;
  }

  async createUser(label: string) {
    const email = `${label}-${randomUUID()}@example.com`;
    const user = await this.prisma.user.create({
      data: {
        email,
        firstName: label,
        lastName: 'Test',
        passwordHash: await bcrypt.hash(PASSWORD, 4),
        status: 'ACTIVE',
        emailVerifiedAt: new Date(),
      },
    });
    const response = await this.call('post', '/auth/login', {
      body: { email, password: PASSWORD },
    });
    return {
      userId: user.id,
      email,
      token: response.body.accessToken as string,
      refreshToken: response.body.refreshToken as string,
    };
  }

  async createMember(
    organizationId: string,
    roleName: string,
  ): Promise<Member> {
    const user = await this.createUser(
      roleName.toLowerCase().replace(' ', '-'),
    );
    const membership = await this.prisma.organizationMembership.create({
      data: {
        organizationId,
        userId: user.userId,
        status: 'ACTIVE',
        joinedAt: new Date(),
        roles: { create: { roleId: this.roleIds[roleName] } },
      },
    });
    return { ...user, membershipId: membership.id };
  }

  async createTenant(name: string): Promise<Tenant> {
    const organization = await this.prisma.organization.create({
      // Without limits: only plans.e2e-spec.ts is about those.
      data: { name, slug: `${name}-${randomUUID()}`, plan: 'PRO' },
    });
    const organizationId = organization.id;
    const [owner, admin, chair] = await Promise.all([
      this.createMember(organizationId, 'Organization Owner'),
      this.createMember(organizationId, 'Organization Admin'),
      this.createMember(organizationId, 'Track Chair'),
    ]);
    const event = await this.createEvent(organizationId, owner.userId, name);
    const reviewer = await this.prisma.reviewer.create({
      data: {
        organizationId,
        userId: chair.userId,
        conferences: { create: { conferenceId: event.conferenceId } },
      },
    });
    return {
      ...event,
      organizationId,
      reviewerId: reviewer.id,
      owner,
      admin,
      chair,
    };
  }

  /** An open conference with one track, session, speaker and price. */
  async createEvent(
    organizationId: string,
    createdBy: string,
    name: string,
    slug = 'main',
  ): Promise<TestEvent> {
    const conference = await this.prisma.conference.create({
      data: {
        organizationId,
        name: `${name} conference`,
        slug,
        startDate: daysFromNow(30),
        endDate: daysFromNow(32),
        timezone: 'Asia/Kolkata',
        status: 'OPEN',
        createdBy,
        settings: {
          create: { registrationEnabled: true, abstractEnabled: true },
        },
      },
    });
    const conferenceId = conference.id;
    const track = await this.prisma.conferenceTrack.create({
      data: { conferenceId, name: `${name} track` },
    });
    const session = await this.prisma.programSession.create({
      data: {
        conferenceId,
        title: `${name} session`,
        sessionDate: daysFromNow(30),
        startTime: daysFromNow(30),
        endTime: daysFromNow(31),
      },
    });
    const speaker = await this.prisma.speaker.create({
      data: { conferenceId, name: `${name} speaker` },
    });
    const category = await this.prisma.registrationCategory.create({
      data: {
        conferenceId,
        name: 'Standard',
        types: {
          create: {
            name: 'Standard',
            price: '100.00',
            currency: 'INR',
            startDate: daysFromNow(-1),
            endDate: daysFromNow(20),
          },
        },
      },
      include: { types: true },
    });
    return {
      conferenceId,
      trackId: track.id,
      sessionId: session.id,
      speakerId: speaker.id,
      categoryId: category.id,
      registrationTypeId: category.types[0].id,
    };
  }

  createRegistration(event: TestEvent, userId: string) {
    return this.prisma.registration.create({
      data: {
        conferenceId: event.conferenceId,
        registrationNumber: `TEST-${randomUUID()}`,
        userId,
        registrationTypeId: event.registrationTypeId,
        status: 'CONFIRMED',
        totalAmount: '100.00',
        currency: 'INR',
        qrCode: randomUUID(),
      },
    });
  }

  createAbstract(
    { conferenceId }: TestEvent,
    submittedBy: string,
    trackId?: string,
    status: 'DRAFT' | 'SUBMITTED' = 'SUBMITTED',
  ) {
    return this.prisma.abstract.create({
      data: {
        conferenceId,
        trackId,
        title: 'An abstract',
        submissionType: 'ORAL',
        status,
        submittedBy,
      },
    });
  }

  async roleNames(membershipId: string): Promise<string[]> {
    const roles = await this.prisma.membershipRole.findMany({
      where: { membershipId },
      include: { role: true },
    });
    return roles.map(({ role }) => role.name);
  }
}

/** Ids of the built-in roles, which global-setup.ts seeds. */
async function builtInRoleIds(
  prisma: PrismaService,
): Promise<Record<string, string>> {
  const roles = await prisma.role.findMany({ where: { organizationId: null } });
  return Object.fromEntries(roles.map(({ id, name }) => [name, id]));
}
