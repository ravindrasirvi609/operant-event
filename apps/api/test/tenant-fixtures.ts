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
import {
  PERMISSION_CATALOGUE,
  SYSTEM_ROLES,
} from '../src/common/permissions/permissions.catalogue';

export const PASSWORD = 'isolation-password';
const DAY = 86_400_000;
const daysFromNow = (days: number) => new Date(Date.now() + days * DAY);

export interface Member {
  userId: string;
  membershipId: string;
  email: string;
  token: string;
}

export interface Tenant {
  organizationId: string;
  conferenceId: string;
  trackId: string;
  sessionId: string;
  speakerId: string;
  reviewerId: string;
  categoryId: string;
  registrationTypeId: string;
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
    };
    const module = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(AUTH_MAILER)
      .useFactory({ factory: () => mailer })
      .compile();
    const app = module.createNestApplication<NestExpressApplication>({
      logger: false,
    });
    configureApp(app);
    // One listening server: otherwise every parallel request starts its own.
    await app.listen(0);
    const prisma = app.get(PrismaService);
    return new TestPlatform(app, prisma, await seedSystemRoles(prisma), sent);
  }

  stop() {
    return this.app.close();
  }

  /** One API call, optionally as a user and within an organization. */
  call(
    method: 'get' | 'post' | 'put' | 'patch',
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
      data: { name, slug: `${name}-${randomUUID()}` },
    });
    const organizationId = organization.id;
    const [owner, admin, chair] = await Promise.all([
      this.createMember(organizationId, 'Organization Owner'),
      this.createMember(organizationId, 'Organization Admin'),
      this.createMember(organizationId, 'Track Chair'),
    ]);
    const conference = await this.prisma.conference.create({
      data: {
        organizationId,
        name: `${name} conference`,
        slug: 'main',
        startDate: daysFromNow(30),
        endDate: daysFromNow(32),
        timezone: 'Asia/Kolkata',
        status: 'OPEN',
        createdBy: owner.userId,
        settings: { create: { registrationEnabled: true } },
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
    const reviewer = await this.prisma.reviewer.create({
      data: { organizationId, userId: chair.userId },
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
      organizationId,
      conferenceId,
      trackId: track.id,
      sessionId: session.id,
      speakerId: speaker.id,
      reviewerId: reviewer.id,
      categoryId: category.id,
      registrationTypeId: category.types[0].id,
      owner,
      admin,
      chair,
    };
  }

  createRegistration(tenant: Tenant, userId: string) {
    return this.prisma.registration.create({
      data: {
        conferenceId: tenant.conferenceId,
        registrationNumber: `TEST-${randomUUID()}`,
        userId,
        registrationTypeId: tenant.registrationTypeId,
        status: 'CONFIRMED',
        totalAmount: '100.00',
        currency: 'INR',
        qrCode: randomUUID(),
      },
    });
  }

  createAbstract(tenant: Tenant, submittedBy: string) {
    return this.prisma.abstract.create({
      data: {
        conferenceId: tenant.conferenceId,
        title: 'An abstract',
        submissionType: 'ORAL',
        status: 'SUBMITTED',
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

/** Same catalogue prisma/seed.ts writes, without its Super Admin bootstrap. */
async function seedSystemRoles(
  prisma: PrismaService,
): Promise<Record<string, string>> {
  const permissionIds = new Map<string, string>();
  for (const permission of PERMISSION_CATALOGUE) {
    const { id } = await prisma.permission.upsert({
      where: { module_action: permission },
      update: {},
      create: permission,
    });
    permissionIds.set(`${permission.module}.${permission.action}`, id);
  }
  const roleIds: Record<string, string> = {};
  for (const definition of SYSTEM_ROLES) {
    const role =
      (await prisma.role.findFirst({
        where: { organizationId: null, name: definition.name },
      })) ??
      (await prisma.role.create({
        data: {
          name: definition.name,
          isSystem: true,
          permissions: {
            create: definition.permissions.map((key) => ({
              permissionId: permissionIds.get(key)!,
            })),
          },
        },
      }));
    roleIds[definition.name] = role.id;
  }
  return roleIds;
}
