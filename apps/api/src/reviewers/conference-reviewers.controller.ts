import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import { CurrentOrganizationId } from '../common/decorators/current-organization.decorator';
import { RequirePermissions } from '../common/decorators/require-permissions.decorator';
import { AllowTrackScope } from '../common/decorators/role-scope.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { PermissionsGuard } from '../common/guards/permissions.guard';
import { PERMISSIONS } from '../common/permissions/permissions.catalogue';
import { AddReviewerDto } from './dto/add-reviewer.dto';
import { ReviewersService } from './reviewers.service';

/** Who reviews for one event. */
@Controller('conferences/:conferenceId/reviewers')
@UseGuards(JwtAuthGuard, PermissionsGuard)
@RequirePermissions(PERMISSIONS.REVIEWER_MANAGE)
export class ConferenceReviewersController {
  constructor(private readonly reviewersService: ReviewersService) {}

  // A chair of one track picks reviewers from the same list.
  @AllowTrackScope()
  @Get()
  findAll(
    @CurrentOrganizationId() organizationId: string,
    @Param('conferenceId') conferenceId: string,
  ) {
    return this.reviewersService.findAll(organizationId, conferenceId);
  }

  @Post()
  add(
    @CurrentOrganizationId() organizationId: string,
    @Param('conferenceId') conferenceId: string,
    @Body() dto: AddReviewerDto,
  ) {
    return this.reviewersService.addToConference(
      organizationId,
      conferenceId,
      dto,
    );
  }

  @Delete(':reviewerId')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(
    @CurrentOrganizationId() organizationId: string,
    @Param('conferenceId') conferenceId: string,
    @Param('reviewerId') reviewerId: string,
  ) {
    return this.reviewersService.removeFromConference(
      organizationId,
      conferenceId,
      reviewerId,
    );
  }
}
