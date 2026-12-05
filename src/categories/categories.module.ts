import { Module } from '@nestjs/common';
import {
  BlogCategoriesController,
  CatalogCategoriesController,
} from './categories.controller';
import { CategoriesService } from './categories.service';

@Module({
  controllers: [CatalogCategoriesController, BlogCategoriesController],
  providers: [CategoriesService],
})
export class CategoriesModule {}
