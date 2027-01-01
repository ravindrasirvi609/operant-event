import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { RegistrationsService } from './registrations.service';
import { RegisterDto } from './dto/register.dto';
import { ListRegistrationsDto } from './dto/list-registrations.dto';
import { CurrentOrganizationId } from '../common/decorators/current-organization.decorator';
import { RequirePermissions } from '../common/decorators/require-permissions.decorator';
import { PermissionsGuard } from '../common/guards/permissions.guard';
import { PERMISSIONS } from '../common/permissions/permissions.catalogue';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import {
  CurrentUser,
  type AuthenticatedUser,
} from '../common/decorators/current-user.decorator';

// Registrant-facing: any authenticated user registering for a conference.
// There is no organization context here, matching AbstractsController.
@UseGuards(JwtAuthGuard)
@Controller()
export class RegistrationsController {
  constructor(private readonly registrationsService: RegistrationsService) {}

  @Post('conferences/:conferenceId/registrations')
  register(
    @CurrentUser() user: AuthenticatedUser,
    @Param('conferenceId') conferenceId: string,
    @Body() dto: RegisterDto,
  ) {
    return this.registrationsService.register(
      conferenceId,
      user.id,
      dto.categoryId,
    );
  }

  @Get('registrations/mine')
  findMine(@CurrentUser() user: AuthenticatedUser) {
    return this.registrationsService.findMine(user.id);
  }

  /** For organizers, unlike the rest of this controller. */
  @UseGuards(PermissionsGuard)
  @RequirePermissions(PERMISSIONS.REGISTRATION_READ)
  @Get('conferences/:conferenceId/registrations')
  findAllForOrganizer(
    @CurrentOrganizationId() organizationId: string,
    @Param('conferenceId') conferenceId: string,
    @Query() query: ListRegistrationsDto,
  ) {
    return this.registrationsService.findAllForOrganizer(
      organizationId,
      conferenceId,
      query,
    );
  }

  @Get('registrations/:id')
  findOwned(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') registrationId: string,
  ) {
    return this.registrationsService.findOwned(user.id, registrationId);
  }
}
