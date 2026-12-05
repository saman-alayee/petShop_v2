import { Module } from '@nestjs/common';
import { AdminSheltersController } from './admin-shelters.controller';
import { MeSheltersController } from './me-shelters.controller';
import { SheltersController } from './shelters.controller';
import { SheltersService } from './shelters.service';

@Module({
  controllers: [
    SheltersController,
    MeSheltersController,
    AdminSheltersController,
  ],
  providers: [SheltersService],
  exports: [SheltersService],
})
export class SheltersModule {}
