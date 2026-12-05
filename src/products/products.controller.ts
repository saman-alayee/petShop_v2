import { Controller, Get, Param, Query } from '@nestjs/common';
import { Public } from '../auth/decorators/auth.decorators';
import { productListQuerySchema } from './dto/products.schemas';
import { ProductsService } from './products.service';

@Controller('products')
export class ProductsController {
  constructor(private readonly products: ProductsService) {}

  @Public()
  @Get()
  list(@Query() query: unknown) {
    return this.products.listPublic(productListQuerySchema.parse(query));
  }

  @Public()
  @Get(':idOrSlug/related')
  related(@Param('idOrSlug') idOrSlug: string, @Query('limit') limit?: string) {
    const parsed = limit ? Number(limit) : 8;
    return this.products.relatedPublic(
      idOrSlug,
      Number.isFinite(parsed) ? parsed : 8,
    );
  }

  @Public()
  @Get(':idOrSlug')
  get(@Param('idOrSlug') idOrSlug: string) {
    return this.products.getPublic(idOrSlug);
  }
}
