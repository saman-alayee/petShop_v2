import { Module } from '@nestjs/common';
import {
  AdoptionListController,
  CartController,
  FavoritesController,
} from './shopping.controller';
import { ShoppingService } from './shopping.service';

@Module({
  controllers: [FavoritesController, CartController, AdoptionListController],
  providers: [ShoppingService],
})
export class ShoppingModule {}
