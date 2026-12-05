import { Controller, Get, Param, Query } from '@nestjs/common';
import { Public } from '../auth/decorators/auth.decorators';
import { PetsService } from './pets.service';

@Controller('pets')
export class PetsController {
  constructor(private readonly pets: PetsService) {}

  @Public()
  @Get()
  list(@Query() query: unknown) {
    return this.pets.listPublic(query);
  }

  @Public()
  @Get(':idOrSlug')
  get(@Param('idOrSlug') idOrSlug: string) {
    return this.pets.getPublic(idOrSlug);
  }
}
