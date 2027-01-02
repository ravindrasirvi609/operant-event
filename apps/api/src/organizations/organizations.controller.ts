import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';

import { OrganizationsService } from './organizations.service';
import { CreateOrganizationDto } from './dto/create-organization.dto';
import { UpdateOrganizationDto } from './dto/update-organization.dto';
import { UpdateOrganizationStatusDto } from './dto/update-organization-status.dto';
import { InviteMemberDto } from './dto/invite-member.dto';
import { UpdateMembershipDto } from './dto/update-membership.dto';
import { UpdatePlanDto } from './dto/update-plan.dto';

import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { PermissionsGuard } from '../common/guards/permissions.guard';
import { SuperAdminGuard } from '../common/guards/super-admin.guard';

import { AllowSuperAdmin } from '../common/decorators/allow-super-admin.decorator';
import { RequirePermissions } from '../common/decorators/require-permissions.decorator';

import {
  CurrentUser,
  type AuthenticatedUser,
} from '../common/decorators/current-user.decorator';
import { CurrentOrganizationId } from '../common/decorators/current-organization.decorator';
import { CurrentEffectivePermissions } from '../common/decorators/current-effective-permissions.decorator';

import { PERMISSIONS } from '../common/permissions/permissions.catalogue';
import { assertMatchingOrganizationId } from '../common/utils/assert-matching-organization-id.util';

@Controller('organizations')
export class OrganizationsController {
  constructor(private readonly organizationsService: OrganizationsService) {}

  /**
   * Only a platform Super Admin may create an organization.
   */
  @UseGuards(JwtAuthGuard, SuperAdminGuard)
  @Post()
  create(@Body() dto: CreateOrganizationDto) {
    return this.organizationsService.create(dto);
  }

  /**
   * Returns organizations where the current user has an active membership.
   */
  @UseGuards(JwtAuthGuard)
  @Get('me')
  findMine(@CurrentUser() user: AuthenticatedUser) {
    return this.organizationsService.findMine(user.id);
  }

  /** Invitations waiting for the current user's answer. */
  @UseGuards(JwtAuthGuard)
  @Get('invitations')
  findMyInvitations(@CurrentUser() user: AuthenticatedUser) {
    return this.organizationsService.findMyInvitations(user.id);
  }

  @UseGuards(JwtAuthGuard)
  @Post('invitations/:membershipId/accept')
  @HttpCode(HttpStatus.NO_CONTENT)
  acceptInvitation(
    @CurrentUser() user: AuthenticatedUser,
    @Param('membershipId') membershipId: string,
  ) {
    return this.organizationsService.acceptInvitation(user.id, membershipId);
  }

  @UseGuards(JwtAuthGuard)
  @Post('invitations/:membershipId/decline')
  @HttpCode(HttpStatus.NO_CONTENT)
  declineInvitation(
    @CurrentUser() user: AuthenticatedUser,
    @Param('membershipId') membershipId: string,
  ) {
    return this.organizationsService.declineInvitation(user.id, membershipId);
  }

  /**
   * Lists every organization for a platform Super Admin.
   */
  @UseGuards(JwtAuthGuard, SuperAdminGuard)
  @Get()
  findAll() {
    return this.organizationsService.findAllForSuperAdmin();
  }

  /**
   * Activates or suspends an organization.
   */
  @UseGuards(JwtAuthGuard, SuperAdminGuard)
  @Patch(':id/status')
  updateStatus(
    @Param('id') id: string,
    @Body() dto: UpdateOrganizationStatusDto,
  ) {
    return this.organizationsService.updateStatus(id, dto.status);
  }

  /** The plan with its limits and use, for those who run the organization. */
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @AllowSuperAdmin()
  @RequirePermissions(PERMISSIONS.ORGANIZATION_UPDATE)
  @Get(':id/plan')
  findPlan(
    @Param('id') id: string,
    @CurrentOrganizationId() organizationId: string,
  ) {
    assertMatchingOrganizationId(id, organizationId);
    return this.organizationsService.findPlan(organizationId);
  }

  /** Organizations pay outside the app, so only a platform Super Admin sets their plan. */
  @UseGuards(JwtAuthGuard, SuperAdminGuard)
  @Patch(':id/plan')
  updatePlan(@Param('id') id: string, @Body() dto: UpdatePlanDto) {
    return this.organizationsService.updatePlan(id, dto);
  }

  /**
   * Updates organization details.
   */
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @AllowSuperAdmin()
  @RequirePermissions(PERMISSIONS.ORGANIZATION_UPDATE)
  @Patch(':id')
  update(
    @Param('id') id: string,
    @CurrentOrganizationId() organizationId: string,
    @Body() dto: UpdateOrganizationDto,
  ) {
    assertMatchingOrganizationId(id, organizationId);
    return this.organizationsService.update(organizationId, dto);
  }

  /**
   * Invites a member.
   * Super Admin access is explicitly allowed by PermissionsGuard.
   */
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @AllowSuperAdmin()
  @RequirePermissions(PERMISSIONS.ORGANIZATION_MANAGE_MEMBERS)
  @Post(':id/members')
  inviteMember(
    @Param('id') id: string,
    @CurrentOrganizationId() organizationId: string,
    @CurrentEffectivePermissions() actorPermissions: Set<string>,
    @Body() dto: InviteMemberDto,
  ) {
    assertMatchingOrganizationId(id, organizationId);
    return this.organizationsService.inviteMember(
      organizationId,
      actorPermissions,
      dto,
    );
  }

  /**
   * Updates a membership.
   */
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @AllowSuperAdmin()
  @RequirePermissions(PERMISSIONS.ORGANIZATION_MANAGE_MEMBERS)
  @Patch(':id/members/:membershipId')
  updateMembership(
    @Param('id') id: string,
    @Param('membershipId') membershipId: string,
    @CurrentOrganizationId() organizationId: string,
    @CurrentEffectivePermissions() actorPermissions: Set<string>,
    @Body() dto: UpdateMembershipDto,
  ) {
    assertMatchingOrganizationId(id, organizationId);
    return this.organizationsService.updateMembership(
      organizationId,
      actorPermissions,
      membershipId,
      dto,
    );
  }

  /**
   * Lists members with their email addresses, for those who manage them.
   */
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @AllowSuperAdmin()
  @RequirePermissions(PERMISSIONS.ORGANIZATION_MANAGE_MEMBERS)
  @Get(':id/members')
  listMembers(
    @Param('id') id: string,
    @CurrentOrganizationId() organizationId: string,
  ) {
    assertMatchingOrganizationId(id, organizationId);
    return this.organizationsService.listMembers(organizationId);
  }

  /**
   * Returns the current user's effective permissions.
   */
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @Get(':id/me/permissions')
  myPermissions(
    @Param('id') id: string,
    @CurrentOrganizationId() organizationId: string,
    @CurrentEffectivePermissions() effectivePermissions: Set<string>,
  ) {
    assertMatchingOrganizationId(id, organizationId);
    return Array.from(effectivePermissions);
  }

  /**
   * Lists roles, for anyone who may hand them out.
   */
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @AllowSuperAdmin()
  @RequirePermissions(PERMISSIONS.ORGANIZATION_MANAGE_MEMBERS)
  @Get(':id/roles')
  listRoles(
    @Param('id') id: string,
    @CurrentOrganizationId() organizationId: string,
  ) {
    assertMatchingOrganizationId(id, organizationId);
    return this.organizationsService.listRoles(organizationId);
  }
}
