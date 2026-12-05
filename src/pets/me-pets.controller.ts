import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import {
  CurrentAuth,
  RequirePermissions,
} from '../auth/decorators/auth.decorators';
import type { AccessClaims } from '../auth/services/token.service';
import { petInputSchema } from './dto/pets.schemas';
import { PetsService } from './pets.service';

@Controller('me/pets')
export class MePetsController {
  constructor(private readonly pets: PetsService) {}

  @RequirePermissions('pets.read')
  @Get()
  list(@CurrentAuth() auth: AccessClaims, @Query() query: unknown) {
    return this.pets.meList(auth, query);
  }

  @RequirePermissions('pets.read')
  @Get(':idOrSlug')
  get(@CurrentAuth() auth: AccessClaims, @Param('idOrSlug') idOrSlug: string) {
    return this.pets.meGet(auth, idOrSlug);
  }

  @RequirePermissions('pets.create')
  @Post()
  create(@CurrentAuth() auth: AccessClaims, @Body() body: unknown) {
    return this.pets.meCreate(auth, petInputSchema.parse(body));
  }

  @RequirePermissions('pets.update')
  @Put(':idOrSlug')
  update(
    @CurrentAuth() auth: AccessClaims,
    @Param('idOrSlug') idOrSlug: string,
    @Body() body: unknown,
  ) {
    return this.pets.meUpdate(auth, idOrSlug, petInputSchema.parse(body));
  }

  @RequirePermissions('pets.delete')
  @Delete(':idOrSlug')
  async remove(
    @CurrentAuth() auth: AccessClaims,
    @Param('idOrSlug') idOrSlug: string,
  ) {
    await this.pets.meDelete(auth, idOrSlug);
    return { ok: true };
  }
}
