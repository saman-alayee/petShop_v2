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
import { z } from 'zod';
import { RequirePermissions } from '../auth/decorators/auth.decorators';
import { petInputSchema } from './dto/pets.schemas';
import { PetsService } from './pets.service';

const adminCreateSchema = petInputSchema.and(
  z.object({ providerId: z.string().min(1) }),
);

@Controller('admin/pets')
export class AdminPetsController {
  constructor(private readonly pets: PetsService) {}

  @RequirePermissions('pets.read')
  @Get()
  list(@Query() query: unknown) {
    return this.pets.adminList(query);
  }

  @RequirePermissions('pets.read')
  @Get(':idOrSlug')
  get(@Param('idOrSlug') idOrSlug: string) {
    return this.pets.adminGet(idOrSlug);
  }

  @RequirePermissions('pets.create')
  @Post()
  create(@Body() body: unknown) {
    return this.pets.adminCreate(adminCreateSchema.parse(body));
  }

  @RequirePermissions('pets.update')
  @Put(':idOrSlug')
  update(@Param('idOrSlug') idOrSlug: string, @Body() body: unknown) {
    return this.pets.adminUpdate(idOrSlug, petInputSchema.parse(body));
  }

  @RequirePermissions('pets.delete')
  @Delete(':idOrSlug')
  async remove(@Param('idOrSlug') idOrSlug: string) {
    await this.pets.adminDelete(idOrSlug);
    return { ok: true };
  }
}
