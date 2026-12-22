import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { ListSpotsDto } from './list-spots.dto';
import { SpotsService } from './spots.service';
import { CreateSpotDto } from './create-spot.dto';
import { UpdateRequestDto } from './update-request.dto';

@Controller('spots')
export class SpotsController {
  constructor(private readonly spotsService: SpotsService) {}

  @Get()
  @UseGuards(JwtAuthGuard)
  list(@Req() req: { userId: string }, @Query() dto: ListSpotsDto) {
    return this.spotsService.findNearby(req.userId, dto);
  }

  @Post()
  @UseGuards(JwtAuthGuard)
  create(@Req() req: { userId: string }, @Body() dto: CreateSpotDto) {
    return this.spotsService.create(req.userId, dto);
  }

  @Get(':spotId')
  @UseGuards(JwtAuthGuard)
  detail(
    @Req() req: { userId: string },
    @Param('spotId', ParseIntPipe) spotId: number,
  ) {
    return this.spotsService.findOne(req.userId, spotId);
  }

  @Post(':spotId/requests')
  @UseGuards(JwtAuthGuard)
  request(
    @Req() req: { userId: string },
    @Param('spotId', ParseIntPipe) spotId: number,
  ) {
    return this.spotsService.request(req.userId, spotId);
  }

  @Get(':spotId/requests')
  @UseGuards(JwtAuthGuard)
  requests(
    @Req() req: { userId: string },
    @Param('spotId', ParseIntPipe) spotId: number,
  ) {
    return this.spotsService.listRequests(req.userId, spotId);
  }

  @Patch(':spotId/requests/:requestId')
  @UseGuards(JwtAuthGuard)
  respond(
    @Req() req: { userId: string },
    @Param('spotId', ParseIntPipe) spotId: number,
    @Param('requestId', ParseIntPipe) requestId: number,
    @Body() dto: UpdateRequestDto,
  ) {
    return this.spotsService.respond(req.userId, spotId, requestId, dto.status);
  }

  @Delete(':spotId/requests/me')
  @UseGuards(JwtAuthGuard)
  cancelRequest(
    @Req() req: { userId: string },
    @Param('spotId', ParseIntPipe) spotId: number,
  ) {
    return this.spotsService.cancelRequest(req.userId, spotId);
  }

  @Delete(':spotId')
  @UseGuards(JwtAuthGuard)
  remove(
    @Req() req: { userId: string },
    @Param('spotId', ParseIntPipe) spotId: number,
  ) {
    return this.spotsService.close(req.userId, spotId);
  }
}
