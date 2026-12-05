import { Controller, Get, Param, Query } from '@nestjs/common';
import { Public } from '../auth/decorators/auth.decorators';
import { SheltersService } from './shelters.service';

@Controller('shelters')
export class SheltersController {
  constructor(private readonly shelters: SheltersService) {}

  @Public()
  @Get()
  list(@Query() query: unknown) {
    return this.shelters.listPublic(query);
  }

  @Public()
  @Get(':idOrSlug/pets')
  pets(@Param('idOrSlug') idOrSlug: string, @Query() query: unknown) {
    return this.shelters.listPetsPublic(idOrSlug, query);
  }

  @Public()
  @Get(':idOrSlug')
  get(@Param('idOrSlug') idOrSlug: string) {
    return this.shelters.getPublic(idOrSlug);
  }
}
