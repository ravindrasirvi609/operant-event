import { Controller, Get, Param, Res, StreamableFile } from '@nestjs/common';
import type { Response } from 'express';
import { PublicEventsService } from './public-events.service';

/** Open to everyone: no login and no organization context. */
@Controller('public/organizations/:organizationSlug')
export class PublicEventsController {
  constructor(private readonly publicEvents: PublicEventsService) {}

  @Get()
  findOrganization(@Param('organizationSlug') organizationSlug: string) {
    return this.publicEvents.findOrganization(organizationSlug);
  }

  @Get('events/:eventSlug')
  findEvent(
    @Param('organizationSlug') organizationSlug: string,
    @Param('eventSlug') eventSlug: string,
  ) {
    return this.publicEvents.findEvent(organizationSlug, eventSlug);
  }

  @Get('logo')
  async findLogo(
    @Param('organizationSlug') organizationSlug: string,
    @Res({ passthrough: true }) response: Response,
  ) {
    const { file, buffer } = await this.publicEvents.findLogo(organizationSlug);
    response.setHeader('X-Content-Type-Options', 'nosniff');
    response.setHeader('Cache-Control', 'public, max-age=300');
    return new StreamableFile(buffer, {
      type: file.mimeType,
      disposition: 'inline',
    });
  }
}
