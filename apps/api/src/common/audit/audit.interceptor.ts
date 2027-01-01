import {
  CallHandler,
  ExecutionContext,
  Injectable,
  Logger,
  NestInterceptor,
} from '@nestjs/common';
import { concatMap, type Observable } from 'rxjs';
import type { AuthenticatedRequest } from '../types/authenticated-request';
import { AuditLogService } from './audit-log.service';
import { redact } from './redact';

/**
 * Records every successful change made on behalf of an organization: any
 * non-GET request that passed PermissionsGuard or SuperAdminGuard. New
 * endpoints are covered without doing anything.
 */
@Injectable()
export class AuditInterceptor implements NestInterceptor {
  private readonly logger = new Logger(AuditInterceptor.name);

  constructor(private readonly auditLog: AuditLogService) {}

  intercept(
    context: ExecutionContext,
    next: CallHandler<unknown>,
  ): Observable<unknown> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const isAudited =
      request.method !== 'GET' &&
      (request.organizationId || request.isPlatformAdminRequest);
    if (!isAudited) {
      return next.handle();
    }

    return next.handle().pipe(
      concatMap(async (result) => {
        try {
          await this.record(context, request, result);
        } catch (error) {
          // The change itself has already been made, so the request succeeded.
          this.logger.error('Could not write the audit log.', error);
        }
        return result;
      }),
    );
  }

  private record(
    context: ExecutionContext,
    request: AuthenticatedRequest,
    result: unknown,
  ): Promise<void> {
    const entityType = context.getClass().name.replace(/Controller$/, '');
    const params = request.params as Record<string, string>;
    const created = (result ?? {}) as { id?: string; conferenceId?: string };
    const targetId = Object.entries(params)
      .filter(([name]) => name !== 'conferenceId')
      .at(-1)?.[1];
    const conferenceId =
      params.conferenceId ??
      (entityType === 'Conferences'
        ? (params.id ?? created.id)
        : created.conferenceId);
    // A platform admin's requests name the organization itself.
    const organizationId = request.organizationId ?? params.id ?? created.id;

    return this.auditLog.record({
      organizationId,
      conferenceId,
      actorUserId: request.user?.id,
      action: context.getHandler().name,
      entityType,
      entityId:
        targetId ?? created.id ?? conferenceId ?? organizationId ?? 'unknown',
      newValues: redact(request.body ?? {}) as Record<string, unknown>,
      ipAddress: request.ip,
      userAgent: request.headers['user-agent']?.slice(0, 300),
    });
  }
}
