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
import { shelterInputSchema } from './dto/shelters.schemas';
import { SheltersService } from './shelters.service';

const adminCreateSchema = shelterInputSchema.extend({
  providerId: z.string().min(1),
});

@Controller('admin/shelters')
export class AdminSheltersController {
  constructor(private readonly shelters: SheltersService) {}

  @RequirePermissions('shelters.read')
  @Get()
  list(@Query() query: unknown) {
    return this.shelters.adminList(query);
  }

  @RequirePermissions('shelters.read')
  @Get(':idOrSlug')
  get(@Param('idOrSlug') idOrSlug: string) {
    return this.shelters.adminGet(idOrSlug);
  }

  @RequirePermissions('shelters.create')
  @Post()
  create(@Body() body: unknown) {
    return this.shelters.adminCreate(adminCreateSchema.parse(body));
  }

  @RequirePermissions('shelters.update')
  @Put(':idOrSlug')
  update(@Param('idOrSlug') idOrSlug: string, @Body() body: unknown) {
    return this.shelters.adminUpdate(idOrSlug, shelterInputSchema.parse(body));
  }

  @RequirePermissions('shelters.delete')
  @Delete(':idOrSlug')
  async remove(@Param('idOrSlug') idOrSlug: string) {
    await this.shelters.adminDelete(idOrSlug);
    return { ok: true };
  }
}
