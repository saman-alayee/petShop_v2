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
import {
  productInputSchema,
  productListQuerySchema,
} from './dto/products.schemas';
import { ProductsService } from './products.service';

@Controller('me/products')
export class MeProductsController {
  constructor(private readonly products: ProductsService) {}

  @RequirePermissions('products.read')
  @Get()
  list(@CurrentAuth() auth: AccessClaims, @Query() query: unknown) {
    return this.products.meList(auth, productListQuerySchema.parse(query));
  }

  @RequirePermissions('products.read')
  @Get(':idOrSlug')
  get(@CurrentAuth() auth: AccessClaims, @Param('idOrSlug') idOrSlug: string) {
    return this.products.meGet(auth, idOrSlug);
  }

  @RequirePermissions('products.create')
  @Post()
  create(@CurrentAuth() auth: AccessClaims, @Body() body: unknown) {
    return this.products.meCreate(auth, productInputSchema.parse(body));
  }

  @RequirePermissions('products.update')
  @Put(':idOrSlug')
  update(
    @CurrentAuth() auth: AccessClaims,
    @Param('idOrSlug') idOrSlug: string,
    @Body() body: unknown,
  ) {
    return this.products.meUpdate(
      auth,
      idOrSlug,
      productInputSchema.parse(body),
    );
  }

  @RequirePermissions('products.delete')
  @Delete(':idOrSlug')
  async remove(
    @CurrentAuth() auth: AccessClaims,
    @Param('idOrSlug') idOrSlug: string,
  ) {
    await this.products.meDelete(auth, idOrSlug);
    return { ok: true };
  }
}
