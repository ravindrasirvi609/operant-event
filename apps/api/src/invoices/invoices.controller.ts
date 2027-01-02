import {
  Controller,
  Get,
  Param,
  StreamableFile,
  UseGuards,
} from '@nestjs/common';
import { InvoicesService } from './invoices.service';
import { contentDisposition } from '../common/utils/content-disposition.util';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { PermissionsGuard } from '../common/guards/permissions.guard';
import { RequirePermissions } from '../common/decorators/require-permissions.decorator';
import {
  CurrentUser,
  type AuthenticatedUser,
} from '../common/decorators/current-user.decorator';
import { CurrentOrganizationId } from '../common/decorators/current-organization.decorator';
import { PERMISSIONS } from '../common/permissions/permissions.catalogue';
import { ScopeTarget } from '../common/decorators/role-scope.decorator';

@Controller()
export class InvoicesController {
  constructor(private readonly invoicesService: InvoicesService) {}

  // Registrant-facing: the invoice is generated automatically once
  // PaymentsService confirms the order PAID — this only reads it back.
  @UseGuards(JwtAuthGuard)
  @Get('orders/:orderId/invoice')
  findOwned(
    @CurrentUser() user: AuthenticatedUser,
    @Param('orderId') orderId: string,
  ) {
    return this.invoicesService.findOwned(user.id, orderId);
  }

  /** The registrant has no organization, so files/:id/download is closed to them. */
  @UseGuards(JwtAuthGuard)
  @Get('orders/:orderId/invoice/download')
  async downloadOwned(
    @CurrentUser() user: AuthenticatedUser,
    @Param('orderId') orderId: string,
  ) {
    const { file, buffer } = await this.invoicesService.downloadOwned(
      user.id,
      orderId,
    );
    return new StreamableFile(buffer, {
      type: file.mimeType,
      disposition: contentDisposition('attachment', file.fileName),
    });
  }

  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @RequirePermissions(PERMISSIONS.PAYMENT_MANAGE)
  @ScopeTarget('order', 'orderId')
  @Get('orders/:orderId/invoice/organizer')
  findForOrganizer(
    @CurrentOrganizationId() organizationId: string,
    @Param('orderId') orderId: string,
  ) {
    return this.invoicesService.findForOrganizer(organizationId, orderId);
  }
}
