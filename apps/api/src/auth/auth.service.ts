import {
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';

import { PrismaService } from '../common/prisma/prisma.service';
import { PasswordService } from '../common/password/password.service';
import { TokenService } from '../common/tokens/token.service';

import { findUserByEmail } from '../common/utils/find-user-by-email.util';
import { normalizeEmail } from '../common/utils/same-email.util';
import { linkSpeakerProfiles } from '../speakers/link-speaker-profiles';

import { deletesAt, formatDeletionDate } from './account-deletion';
import { AUTH_MAILER, type AuthMailer } from './auth-mailer.interface';

import type { RegisterDto } from './dto/register.dto';
import type { LoginDto } from './dto/login.dto';
import type { RefreshDto } from './dto/refresh.dto';
import type { VerifyEmailDto } from './dto/verify-email.dto';
import type { RequestPasswordResetDto } from './dto/request-password-reset.dto';
import type { ConfirmPasswordResetDto } from './dto/confirm-password-reset.dto';

const INVALID_CREDENTIALS_MESSAGE = 'Invalid email or password.';

const EMAIL_VERIFICATION_TTL_MS = 1000 * 60 * 60 * 24; // 24h

const PASSWORD_RESET_TTL_MS = 1000 * 60 * 30; // 30 min

/** How long a renewed session may be renewed again with the old token. */
const LOST_ANSWER_MS = 60 * 1000;

/** How long an ended session is kept. */
const ENDED_SESSION_MS = 1000 * 60 * 60 * 24;

const INVALID_LINK_MESSAGE = 'This link is invalid or has expired.';

export interface AuthenticatedSummary {
  id: string;
  email: string;
}

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
  user: AuthenticatedSummary;
}

export interface SessionSummary {
  id: string;
  userAgent: string | null;
  ipAddress: string | null;
  createdAt: Date;
  expiresAt: Date;
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly passwordService: PasswordService,
    private readonly tokenService: TokenService,
    @Inject(AUTH_MAILER) private readonly mailer: AuthMailer,
  ) {}

  async register(dto: RegisterDto): Promise<AuthenticatedSummary> {
    const existing = await findUserByEmail(this.prisma, dto.email);

    if (existing) {
      throw new ConflictException('An account with this email already exists.');
    }

    const passwordHash = await this.passwordService.hash(dto.password);

    const user = await this.prisma.user.create({
      data: {
        email: normalizeEmail(dto.email),
        passwordHash,
        firstName: dto.firstName,
        lastName: dto.lastName,
        status: 'ACTIVE',
      },
    });

    await this.issueEmailVerification(user);

    return {
      id: user.id,
      email: user.email,
    };
  }

  async login(
    dto: LoginDto,
    context: { userAgent?: string; ipAddress?: string } = {},
  ): Promise<TokenPair> {
    const account = await findUserByEmail(this.prisma, dto.email);
    const user =
      account &&
      (await this.prisma.user.findUnique({
        where: { id: account.id },
        // The one query that needs it — PrismaService omits it everywhere else.
        omit: { passwordHash: false },
      }));

    if (!user) {
      throw new UnauthorizedException(INVALID_CREDENTIALS_MESSAGE);
    }

    const passwordMatches = await this.passwordService.compare(
      dto.password,
      user.passwordHash,
    );

    if (!passwordMatches) {
      throw new UnauthorizedException(INVALID_CREDENTIALS_MESSAGE);
    }

    if (this.isBlocked(user)) {
      throw new ForbiddenException('This account is not active.');
    }

    if (user.deletionRequestedAt) {
      if (!dto.keepAccount) {
        throw new ForbiddenException({
          error: 'ACCOUNT_DELETION_PENDING',
          message: `This account will be deleted on ${formatDeletionDate(deletesAt(user.deletionRequestedAt))}. You can keep it until then: log in on the website and choose “Keep my account”.`,
        });
      }
      const { count } = await this.prisma.user.updateMany({
        where: { id: user.id, deletedAt: null },
        data: { deletionRequestedAt: null },
      });
      if (count === 0) {
        throw new UnauthorizedException(INVALID_CREDENTIALS_MESSAGE);
      }
    }

    await this.prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    const tokens = await this.issueSession(user, context);

    return {
      ...tokens,
      user: {
        id: user.id,
        email: user.email,
      },
    };
  }

  async refresh(
    dto: RefreshDto,
    context: { userAgent?: string; ipAddress?: string } = {},
  ): Promise<TokenPair> {
    const tokenHash = this.tokenService.hashRefreshToken(dto.refreshToken);

    const session = await this.prisma.session.findFirst({
      where: {
        refreshTokenHash: tokenHash,
        expiresAt: {
          gt: new Date(),
        },
        // A token is good for one renewal. When its answer got lost, asking
        // again a moment later is still the same person.
        OR: [
          { revokedAt: null },
          { rotatedAt: { gt: new Date(Date.now() - LOST_ANSWER_MS) } },
        ],
      },
    });

    if (!session) {
      throw new UnauthorizedException(
        'Refresh token is invalid or has expired.',
      );
    }

    const user = await this.prisma.user.findUnique({
      where: {
        id: session.userId,
      },
    });

    if (!user || this.isBlocked(user) || user.deletionRequestedAt) {
      throw new UnauthorizedException(
        'Refresh token is invalid or has expired.',
      );
    }

    const now = new Date();
    await this.prisma.session.updateMany({
      where: { id: session.id, revokedAt: null },
      data: { revokedAt: now, rotatedAt: now },
    });

    const tokens = await this.issueSession(user, context);

    return {
      ...tokens,
      user: {
        id: user.id,
        email: user.email,
      },
    };
  }

  async logout(refreshToken: string): Promise<void> {
    const session = await this.prisma.session.findFirst({
      where: {
        refreshTokenHash: this.tokenService.hashRefreshToken(refreshToken),
      },
      select: { id: true, userId: true },
    });
    if (session) {
      await this.endSessions(session.userId, session.id);
    }
  }

  async verifyEmail(dto: VerifyEmailDto): Promise<void> {
    const tokenHash = this.tokenService.hashRefreshToken(dto.token);

    const record = await this.prisma.emailVerificationToken.findFirst({
      where: {
        tokenHash,
        usedAt: null,
        expiresAt: {
          gt: new Date(),
        },
      },
    });

    if (!record) {
      throw new UnauthorizedException(INVALID_LINK_MESSAGE);
    }

    await this.prisma.emailVerificationToken.update({
      where: {
        id: record.id,
      },
      data: {
        usedAt: new Date(),
      },
    });

    await this.prisma.user.update({
      where: {
        id: record.userId,
      },
      data: {
        emailVerifiedAt: new Date(),
      },
    });
    await linkSpeakerProfiles(this.prisma, record.userId);
  }

  /**
   * Always resolves successfully regardless of whether
   * the email exists — prevents account enumeration.
   */
  async requestPasswordReset(dto: RequestPasswordResetDto): Promise<void> {
    const user = await findUserByEmail(this.prisma, dto.email);

    if (!user) {
      return;
    }

    const { token, tokenHash } = this.tokenService.issueRefreshToken();

    await this.prisma.passwordResetToken.create({
      data: {
        userId: user.id,
        tokenHash,
        expiresAt: new Date(Date.now() + PASSWORD_RESET_TTL_MS),
      },
    });

    await this.deliver('password reset', user.id, () =>
      this.mailer.sendPasswordReset(
        { email: user.email, firstName: user.firstName },
        token,
      ),
    );
  }

  async confirmPasswordReset(dto: ConfirmPasswordResetDto): Promise<void> {
    const tokenHash = this.tokenService.hashRefreshToken(dto.token);

    const record = await this.prisma.passwordResetToken.findFirst({
      where: {
        tokenHash,
        usedAt: null,
        expiresAt: {
          gt: new Date(),
        },
      },
    });

    if (!record) {
      throw new UnauthorizedException(INVALID_LINK_MESSAGE);
    }

    const passwordHash = await this.passwordService.hash(dto.newPassword);

    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: record.userId },
      select: { status: true, emailVerifiedAt: true },
    });
    const isFirstPassword = user.status === 'INVITED';

    await this.prisma.user.update({
      where: { id: record.userId },
      data: {
        passwordHash,
        // The link only reached them by email, so the address is theirs.
        emailVerifiedAt: user.emailVerifiedAt ?? new Date(),
        ...(isFirstPassword && { status: 'ACTIVE' }),
      },
    });
    await linkSpeakerProfiles(this.prisma, record.userId);

    // Choosing a first password accepts the invitations that asked for it. An
    // ordinary reset must not: those are accepted or declined in the app.
    if (isFirstPassword) {
      await this.prisma.organizationMembership.updateMany({
        where: { userId: record.userId, status: 'INVITED' },
        data: { status: 'ACTIVE', joinedAt: new Date() },
      });
    }

    // Links sent earlier must not set yet another password.
    await this.prisma.passwordResetToken.updateMany({
      where: { userId: record.userId, usedAt: null },
      data: { usedAt: new Date() },
    });

    // A changed password invalidates every existing session,
    // not just this device.
    await this.endSessions(record.userId);
  }

  async listSessions(userId: string): Promise<SessionSummary[]> {
    return this.prisma.session.findMany({
      where: {
        userId,
        revokedAt: null,
        expiresAt: { gt: new Date() },
      },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        userAgent: true,
        ipAddress: true,
        createdAt: true,
        expiresAt: true,
      },
    });
  }

  /**
   * Returns the current user's profile.
   *
   * `isReviewer` and `isSpeaker` say which personal pages to offer. What the
   * person does at each event is in `GET my-events`.
   */
  async getProfile(userId: string) {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: {
        id: userId,
      },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        isSuperAdmin: true,
      },
    });

    const [reviewer, speaker] = await Promise.all([
      this.prisma.reviewer.findFirst({
        where: { userId, status: 'ACTIVE' },
        select: { id: true },
      }),
      this.prisma.speaker.findFirst({
        where: { userId },
        select: { id: true },
      }),
    ]);

    return {
      id: user.id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      isSuperAdmin: user.isSuperAdmin,
      isReviewer: Boolean(reviewer),
      isSpeaker: Boolean(speaker),
    };
  }

  async revokeSession(userId: string, sessionId: string): Promise<void> {
    const session = await this.prisma.session.findFirst({
      where: { id: sessionId, userId },
      select: { id: true },
    });

    if (!session) {
      throw new ForbiddenException('This session does not belong to you.');
    }
    await this.endSessions(userId, sessionId);
  }

  /** Ends one session or all of them, for good: no renewed token works either. */
  private async endSessions(userId: string, sessionId?: string) {
    await this.prisma.session.updateMany({
      where: { userId, id: sessionId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    await this.prisma.session.updateMany({
      where: { userId, rotatedAt: { not: null } },
      data: { rotatedAt: null },
    });
  }

  /**
   * The account or the link exists by now, so a mail server that is down must
   * not look like a failure: they can ask for another link later.
   */
  private async deliver(
    what: string,
    userId: string,
    send: () => Promise<void>,
  ): Promise<void> {
    try {
      await send();
    } catch (error) {
      this.logger.error(
        `The ${what} email to user ${userId} could not be sent.`,
        error instanceof Error ? error.stack : String(error),
      );
    }
  }

  private isBlocked(user: { status: string }): boolean {
    return user.status === 'SUSPENDED' || user.status === 'DEACTIVATED';
  }

  private async issueEmailVerification(user: {
    id: string;
    email: string;
    firstName: string;
  }): Promise<void> {
    const { token, tokenHash } = this.tokenService.issueRefreshToken();

    await this.prisma.emailVerificationToken.create({
      data: {
        userId: user.id,
        tokenHash,
        expiresAt: new Date(Date.now() + EMAIL_VERIFICATION_TTL_MS),
      },
    });

    await this.deliver('confirmation', user.id, () =>
      this.mailer.sendEmailVerification(
        { email: user.email, firstName: user.firstName },
        token,
      ),
    );
  }

  private async issueSession(
    user: {
      id: string;
      email: string;
    },
    context: {
      userAgent?: string;
      ipAddress?: string;
    },
  ): Promise<{
    accessToken: string;
    refreshToken: string;
  }> {
    const accessToken = this.tokenService.signAccessToken({
      sub: user.id,
      email: user.email,
    });

    const issued = this.tokenService.issueRefreshToken();

    const longAgo = new Date(Date.now() - ENDED_SESSION_MS);
    await this.prisma.session.deleteMany({
      where: {
        userId: user.id,
        OR: [{ expiresAt: { lt: longAgo } }, { revokedAt: { lt: longAgo } }],
      },
    });
    await this.prisma.session.create({
      data: {
        userId: user.id,
        refreshTokenHash: issued.tokenHash,
        userAgent: context.userAgent ?? null,
        ipAddress: context.ipAddress ?? null,
        expiresAt: issued.expiresAt,
      },
    });

    return {
      accessToken,
      refreshToken: issued.token,
    };
  }
}
