import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { AllowSuperAdmin } from '../decorators/allow-super-admin.decorator';
import { CurrentOrganizationId } from '../decorators/current-organization.decorator';
import { RequirePermissions } from '../decorators/require-permissions.decorator';
import { JwtAuthGuard } from '../guards/jwt-auth.guard';
import { PermissionsGuard } from '../guards/permissions.guard';
import { PageQueryDto } from '../pagination/page';
import { PERMISSIONS } from '../permissions/permissions.catalogue';
import { AuditLogService } from './audit-log.service';

@Controller('audit-log')
@UseGuards(JwtAuthGuard, PermissionsGuard)
@AllowSuperAdmin()
@RequirePermissions(PERMISSIONS.AUDIT_VIEW)
export class AuditLogController {
  constructor(private readonly auditLog: AuditLogService) {}

  @Get()
  findAll(
    @CurrentOrganizationId() organizationId: string,
    @Query() query: PageQueryDto,
  ) {
    return this.auditLog.findAll(organizationId, query);
  }
}
