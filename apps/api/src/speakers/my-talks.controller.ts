import { Body, Controller, Get, Param, Patch, UseGuards } from '@nestjs/common';
import {
  CurrentUser,
  type AuthenticatedUser,
} from '../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { UpdateMyProfileDto } from './dto/update-my-profile.dto';
import { MyTalksService } from './my-talks.service';

/** For the speaker, who need not be a member of the organization. */
@UseGuards(JwtAuthGuard)
@Controller('my-talks')
export class MyTalksController {
  constructor(private readonly myTalksService: MyTalksService) {}

  @Get()
  findMine(@CurrentUser() user: AuthenticatedUser) {
    return this.myTalksService.findMine(user.id);
  }

  @Patch(':speakerId')
  updateProfile(
    @CurrentUser() user: AuthenticatedUser,
    @Param('speakerId') speakerId: string,
    @Body() dto: UpdateMyProfileDto,
  ) {
    return this.myTalksService.updateProfile(user.id, speakerId, dto);
  }
}
