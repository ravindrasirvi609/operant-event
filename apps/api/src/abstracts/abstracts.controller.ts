import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Put,
  Res,
  StreamableFile,
  UseGuards,
} from '@nestjs/common';
import type { Response } from 'express';
import { AbstractContentService } from './abstract-content.service';
import { AbstractsService } from './abstracts.service';
import { CreateAbstractDto } from './dto/create-abstract.dto';
import { SaveVersionDto } from './dto/save-version.dto';
import { SetAuthorsDto } from './dto/set-authors.dto';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { PermissionsGuard } from '../common/guards/permissions.guard';
import { RequirePermissions } from '../common/decorators/require-permissions.decorator';
import {
  CurrentUser,
  type AuthenticatedUser,
} from '../common/decorators/current-user.decorator';
import { CurrentOrganizationId } from '../common/decorators/current-organization.decorator';
import { PERMISSIONS } from '../common/permissions/permissions.catalogue';
import { AllowTrackScope, AllowedTrackIds, ScopeTarget } from '../common/decorators/role-scope.decorator';

// Author-facing: any authenticated user acting on their own submissions.
// There is no organization context here — an author is not necessarily a
// member of the organization running the conference they're submitting to.
@Controller()
export class AbstractsController {
  constructor(
    private readonly abstractsService: AbstractsService,
    private readonly abstractContent: AbstractContentService,
  ) {}

  @UseGuards(JwtAuthGuard)
  @Post('conferences/:conferenceId/abstracts')
  createDraft(
    @CurrentUser() user: AuthenticatedUser,
    @Param('conferenceId') conferenceId: string,
    @Body() dto: CreateAbstractDto,
  ) {
    return this.abstractsService.createDraft(conferenceId, user.id, dto);
  }

  @UseGuards(JwtAuthGuard)
  @Get('abstracts/mine')
  findMine(@CurrentUser() user: AuthenticatedUser) {
    return this.abstractsService.findMine(user.id);
  }

  @UseGuards(JwtAuthGuard)
  @Get('abstracts/:id')
  findOwned(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') abstractId: string,
  ) {
    return this.abstractsService.findOwnedWithDetail(user.id, abstractId);
  }

  @UseGuards(JwtAuthGuard)
  @Put('abstracts/:id/versions')
  saveVersion(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') abstractId: string,
    @Body() dto: SaveVersionDto,
  ) {
    return this.abstractsService.saveVersion(user.id, abstractId, dto);
  }

  @UseGuards(JwtAuthGuard)
  @Post('abstracts/:id/submit')
  submit(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') abstractId: string,
  ) {
    return this.abstractsService.submit(user.id, abstractId, false);
  }

  @UseGuards(JwtAuthGuard)
  @Post('abstracts/:id/withdraw')
  withdraw(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') abstractId: string,
  ) {
    return this.abstractsService.withdraw(user.id, abstractId);
  }

  @UseGuards(JwtAuthGuard)
  @Put('abstracts/:id/authors')
  setAuthors(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') abstractId: string,
    @Body() dto: SetAuthorsDto,
  ) {
    return this.abstractsService.setAuthors(user.id, abstractId, dto.authors);
  }

  // Organizer-facing: requires organization membership + permissions.
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @RequirePermissions(PERMISSIONS.ABSTRACT_READ)
  @AllowTrackScope()
  @Get('conferences/:conferenceId/abstracts')
  findAllForOrganizer(
    @CurrentOrganizationId() organizationId: string,
    @Param('conferenceId') conferenceId: string,
    @AllowedTrackIds() trackIds: string[] | undefined,
  ) {
    return this.abstractsService.findAllForOrganizer(
      organizationId,
      conferenceId,
      trackIds,
    );
  }

  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @RequirePermissions(PERMISSIONS.ABSTRACT_READ)
  @ScopeTarget('abstract', 'id')
  @Get('conferences/:conferenceId/abstracts/:id')
  findContentForOrganizer(
    @CurrentOrganizationId() organizationId: string,
    @Param('conferenceId') conferenceId: string,
    @Param('id') abstractId: string,
  ) {
    return this.abstractContent.forOrganizer(
      organizationId,
      conferenceId,
      abstractId,
    );
  }

  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @RequirePermissions(PERMISSIONS.ABSTRACT_READ)
  @ScopeTarget('abstract', 'id')
  @Get('conferences/:conferenceId/abstracts/:id/files/:fieldKey')
  async downloadForOrganizer(
    @CurrentOrganizationId() organizationId: string,
    @Param('conferenceId') conferenceId: string,
    @Param('id') abstractId: string,
    @Param('fieldKey') fieldKey: string,
    @Res({ passthrough: true }) response: Response,
  ) {
    return sendDownload(
      response,
      await this.abstractContent.fileForOrganizer(
        organizationId,
        conferenceId,
        abstractId,
        fieldKey,
      ),
    );
  }

  // Reviewer-facing: the abstract behind one of the user's own assignments.

  @UseGuards(JwtAuthGuard)
  @Get('review-assignments/:id/abstract')
  findContentForReviewer(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') assignmentId: string,
  ) {
    return this.abstractContent.forReviewer(user.id, assignmentId);
  }

  @UseGuards(JwtAuthGuard)
  @Get('review-assignments/:id/abstract/files/:fieldKey')
  async downloadForReviewer(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') assignmentId: string,
    @Param('fieldKey') fieldKey: string,
    @Res({ passthrough: true }) response: Response,
  ) {
    return sendDownload(
      response,
      await this.abstractContent.fileForReviewer(
        user.id,
        assignmentId,
        fieldKey,
      ),
    );
  }

  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @RequirePermissions(PERMISSIONS.ABSTRACT_OVERRIDE_DEADLINE)
  @ScopeTarget('abstract', 'id')
  @Post('conferences/:conferenceId/abstracts/:id/force-submit')
  forceSubmit(
    @CurrentOrganizationId() organizationId: string,
    @Param('conferenceId') conferenceId: string,
    @Param('id') abstractId: string,
  ) {
    return this.abstractsService.forceSubmit(
      organizationId,
      conferenceId,
      abstractId,
    );
  }
}

/** Always a download, never opened in the page: the file comes from the public. */
function sendDownload(
  response: Response,
  { fileName, buffer }: { fileName: string; buffer: Buffer },
) {
  response.attachment(fileName);
  response.setHeader('Cache-Control', 'private, no-store');
  return new StreamableFile(buffer, { type: 'application/octet-stream' });
}
