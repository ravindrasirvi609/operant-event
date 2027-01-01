import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ConferenceFormFieldsService } from './conference-form-fields.service';
import { CreateFormFieldDto } from './dto/create-form-field.dto';
import { UpdateFormFieldDto } from './dto/update-form-field.dto';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { PermissionsGuard } from '../common/guards/permissions.guard';
import { RequirePermissions } from '../common/decorators/require-permissions.decorator';
import { CurrentOrganizationId } from '../common/decorators/current-organization.decorator';
import { PERMISSIONS } from '../common/permissions/permissions.catalogue';
import { AllowTrackScope } from '../common/decorators/role-scope.decorator';

@Controller('conferences/:conferenceId/form-fields-for-submission')
@UseGuards(JwtAuthGuard)
export class SubmissionFormFieldsController {
  constructor(
    private readonly formFieldsService: ConferenceFormFieldsService,
  ) {}

  /** No org context — an author filling out a submission has no organization membership. */
  @Get()
  findActiveForSubmission(@Param('conferenceId') conferenceId: string) {
    return this.formFieldsService.findActiveForSubmission(conferenceId);
  }
}

@Controller('conferences/:conferenceId/form-fields')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class ConferenceFormFieldsController {
  constructor(
    private readonly formFieldsService: ConferenceFormFieldsService,
  ) {}

  /**
   * Conference admins need to see both ACTIVE and DISABLED fields so that
   * disabled fields can be enabled again from the Form Builder.
   */
  @AllowTrackScope()
  @RequirePermissions(PERMISSIONS.CONFERENCE_READ)
  @Get()
  findAll(
    @CurrentOrganizationId() organizationId: string,
    @Param('conferenceId') conferenceId: string,
  ) {
    return this.formFieldsService.findAll(organizationId, conferenceId);
  }

  @RequirePermissions(PERMISSIONS.CONFERENCE_UPDATE)
  @Post()
  create(
    @CurrentOrganizationId() organizationId: string,
    @Param('conferenceId') conferenceId: string,
    @Body() dto: CreateFormFieldDto,
  ) {
    return this.formFieldsService.create(organizationId, conferenceId, dto);
  }

  @RequirePermissions(PERMISSIONS.CONFERENCE_UPDATE)
  @Patch(':fieldId')
  update(
    @Param('conferenceId') conferenceId: string,
    @Param('fieldId') fieldId: string,
    @CurrentOrganizationId() organizationId: string,
    @Body() dto: UpdateFormFieldDto,
  ) {
    return this.formFieldsService.update(
      organizationId,
      conferenceId,
      fieldId,
      dto,
    );
  }
}