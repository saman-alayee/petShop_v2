import { Module } from '@nestjs/common';
import { MulterModule } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import { MediaController, MediaServeController } from './media.controller';
import { MediaService } from './media.service';

@Module({
  imports: [
    MulterModule.register({
      storage: memoryStorage(),
      limits: { fileSize: 5_242_880 },
    }),
  ],
  controllers: [MediaController, MediaServeController],
  providers: [MediaService],
})
export class MediaModule {}
