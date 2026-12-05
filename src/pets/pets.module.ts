import { Module } from '@nestjs/common';
import { AdminPetsController } from './admin-pets.controller';
import { MePetsController } from './me-pets.controller';
import { PetsController } from './pets.controller';
import { PetsService } from './pets.service';

@Module({
  controllers: [PetsController, MePetsController, AdminPetsController],
  providers: [PetsService],
  exports: [PetsService],
})
export class PetsModule {}
