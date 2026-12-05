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
import {
  productInputSchema,
  productListQuerySchema,
} from './dto/products.schemas';
import { ProductsService } from './products.service';

const adminCreateSchema = productInputSchema.extend({
  providerId: z.string().min(1),
});
const adminUpdateSchema = productInputSchema.extend({
  providerId: z.string().min(1).optional(),
});

@Controller('admin/products')
export class AdminProductsController {
  constructor(private readonly products: ProductsService) {}

  @RequirePermissions('products.read')
  @Get()
  list(@Query() query: unknown) {
    return this.products.adminList(productListQuerySchema.parse(query));
  }

  @RequirePermissions('products.read')
  @Get(':idOrSlug')
  get(@Param('idOrSlug') idOrSlug: string) {
    return this.products.adminGet(idOrSlug);
  }

  @RequirePermissions('products.create')
  @Post()
  create(@Body() body: unknown) {
    return this.products.adminCreate(adminCreateSchema.parse(body));
  }

  @RequirePermissions('products.update')
  @Put(':idOrSlug')
  update(@Param('idOrSlug') idOrSlug: string, @Body() body: unknown) {
    return this.products.adminUpdate(idOrSlug, adminUpdateSchema.parse(body));
  }

  @RequirePermissions('products.delete')
  @Delete(':idOrSlug')
  async remove(@Param('idOrSlug') idOrSlug: string) {
    await this.products.adminDelete(idOrSlug);
    return { ok: true };
  }
}
