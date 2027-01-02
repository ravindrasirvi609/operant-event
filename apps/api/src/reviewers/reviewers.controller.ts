import {
  Body,
  Controller,
  Get,
  Param,
  Put,
  UseGuards,
} from '@nestjs/common';
import { ReviewersService } from './reviewers.service';
import { UpdateReviewerProfileDto } from './dto/update-reviewer-profile.dto';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { PermissionsGuard } from '../common/guards/permissions.guard';
import { RequirePermissions } from '../common/decorators/require-permissions.decorator';
import { CurrentOrganizationId } from '../common/decorators/current-organization.decorator';
import { PERMISSIONS } from '../common/permissions/permissions.catalogue';
import { AllowAnyScope } from '../common/decorators/role-scope.decorator';

@Controller('reviewers')
@UseGuards(JwtAuthGuard, PermissionsGuard)
@RequirePermissions(PERMISSIONS.REVIEWER_MANAGE)
export class ReviewersController {
  constructor(private readonly reviewersService: ReviewersService) {}

  @AllowAnyScope()
  @Get()
  findAll(@CurrentOrganizationId() organizationId: string) {
    return this.reviewersService.findAll(organizationId);
  }

  @Put(':reviewerId/profile')
  updateProfile(
    @CurrentOrganizationId() organizationId: string,
    @Param('reviewerId') reviewerId: string,
    @Body() dto: UpdateReviewerProfileDto,
  ) {
    return this.reviewersService.updateProfile(organizationId, reviewerId, dto);
  }
}
