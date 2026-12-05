import { Controller, Get } from '@nestjs/common';
import { Public } from '../auth/decorators/auth.decorators';
import { CategoriesService } from './categories.service';

@Controller('catalog')
export class CatalogCategoriesController {
  constructor(private readonly categories: CategoriesService) {}

  @Public()
  @Get('categories')
  listCategories() {
    return this.categories.listProductCategories();
  }

  @Public()
  @Get('species')
  listSpecies() {
    return this.categories.listSpeciesFacets();
  }

  @Public()
  @Get('cities')
  listCities() {
    return this.categories.listCities();
  }
}

@Controller('blog')
export class BlogCategoriesController {
  constructor(private readonly categories: CategoriesService) {}

  @Public()
  @Get('categories')
  listBlogCategories() {
    return this.categories.listBlogCategories();
  }
}
