import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';
import { AccountDeletionService } from './account-deletion.service';
import { AuthService } from './auth.service';
import { DeleteAccountDto } from './dto/delete-account.dto';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { RefreshDto } from './dto/refresh.dto';
import { VerifyEmailDto } from './dto/verify-email.dto';
import { RequestPasswordResetDto } from './dto/request-password-reset.dto';
import { ConfirmPasswordResetDto } from './dto/confirm-password-reset.dto';
import { RateLimiterService } from '../common/rate-limit/rate-limiter.service';
import {
  loginLimits,
  passwordResetLimits,
  registrationLimits,
} from './auth-rate-limits';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import {
  CurrentUser,
  type AuthenticatedUser,
} from '../common/decorators/current-user.decorator';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly accountDeletion: AccountDeletionService,
    private readonly rateLimiter: RateLimiterService,
  ) {}

  @Post('register')
  async register(@Body() dto: RegisterDto, @Req() request: Request) {
    await this.rateLimiter.consume(registrationLimits(this.clientIp(request)));
    return this.authService.register(dto);
  }

  @Post('login')
  async login(@Body() dto: LoginDto, @Req() request: Request) {
    // Counted before the password is checked, so simultaneous guesses can't
    // slip past the limit together.
    const limits = loginLimits(dto.email, this.clientIp(request));
    await this.rateLimiter.consume(limits);
    const result = await this.authService.login(
      dto,
      this.requestContext(request),
    );
    await this.rateLimiter.refund(limits);
    return result;
  }

  @Post('refresh')
  refresh(@Body() dto: RefreshDto, @Req() request: Request) {
    return this.authService.refresh(dto, this.requestContext(request));
  }

  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  logout(@Body() dto: RefreshDto) {
    return this.authService.logout(dto.refreshToken);
  }

  @Post('verify-email')
  @HttpCode(HttpStatus.NO_CONTENT)
  verifyEmail(@Body() dto: VerifyEmailDto) {
    return this.authService.verifyEmail(dto);
  }

  @Post('password-reset/request')
  @HttpCode(HttpStatus.NO_CONTENT)
  async requestPasswordReset(
    @Body() dto: RequestPasswordResetDto,
    @Req() request: Request,
  ) {
    await this.rateLimiter.consume(
      passwordResetLimits(dto.email, this.clientIp(request)),
    );
    return this.authService.requestPasswordReset(dto);
  }

  @Post('password-reset/confirm')
  @HttpCode(HttpStatus.NO_CONTENT)
  confirmPasswordReset(@Body() dto: ConfirmPasswordResetDto) {
    return this.authService.confirmPasswordReset(dto);
  }

  /** Returns the authenticated user's profile, including the `isSuperAdmin`
   *  flag that the frontend uses to show/hide platform-admin UI. */
  @UseGuards(JwtAuthGuard)
  @Get('me')
  getProfile(@CurrentUser() user: AuthenticatedUser) {
    return this.authService.getProfile(user.id);
  }

  /** Closes the caller's account. The password is asked again: a phone left open must not be enough. */
  @UseGuards(JwtAuthGuard)
  @Post('account-deletion')
  @HttpCode(HttpStatus.OK)
  async deleteAccount(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: DeleteAccountDto,
    @Req() request: Request,
  ) {
    const limits = loginLimits(user.email, this.clientIp(request));
    await this.rateLimiter.consume(limits);
    const result = await this.accountDeletion.request(user.id, dto.password);
    await this.rateLimiter.refund(limits);
    return result;
  }

  @UseGuards(JwtAuthGuard)
  @Get('sessions')
  listSessions(@CurrentUser() user: AuthenticatedUser) {
    return this.authService.listSessions(user.id);
  }

  @UseGuards(JwtAuthGuard)
  @Delete('sessions/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  revokeSession(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') sessionId: string,
  ) {
    return this.authService.revokeSession(user.id, sessionId);
  }

  private clientIp(request: Request): string {
    return request.ip ?? 'unknown';
  }

  private requestContext(request: Request): {
    userAgent?: string;
    ipAddress?: string;
  } {
    return {
      userAgent: request.headers['user-agent'],
      ipAddress: request.ip,
    };
  }
}
