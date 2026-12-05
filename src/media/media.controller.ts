import {
  Controller,
  Get,
  Param,
  Post,
  Req,
  Res,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Request, Response } from 'express';
import { createReadStream, existsSync } from 'node:fs';
import { memoryStorage } from 'multer';
import { CurrentAuth, Public } from '../auth/decorators/auth.decorators';
import type { AccessClaims } from '../auth/services/token.service';
import { notFound, validation } from '../common/problems/problem';
import { uploadMetaSchema } from './dto/media.schemas';
import { MediaService } from './media.service';

@Controller('media/uploads')
export class MediaController {
  constructor(private readonly media: MediaService) {}

  @Post()
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      limits: { fileSize: 5 * 1024 * 1024 },
    }),
  )
  async upload(
    @CurrentAuth() auth: AccessClaims,
    @UploadedFile() file: Express.Multer.File | undefined,
  ) {
    if (!file?.buffer?.length) {
      throw validation([{ field: 'file', code: 'required' }]);
    }
    const meta = uploadMetaSchema.parse({
      filename: file.originalname,
      contentType: file.mimetype,
      size: file.size,
    });
    return this.media.createUpload(auth.userId, meta, file.buffer);
  }

  @Get(':id')
  get(@CurrentAuth() auth: AccessClaims, @Param('id') id: string) {
    return this.media.getUpload(id, auth.userId);
  }
}

@Controller('media')
export class MediaServeController {
  constructor(private readonly media: MediaService) {}

  @Public()
  @Get('*path')
  serve(@Req() req: Request, @Res() res: Response) {
    const path = req.path.startsWith('/media/')
      ? req.path
      : `/media/${req.path}`;
    const abs = this.media.resolveAbsolutePath(path);
    if (!existsSync(abs)) {
      throw notFound('Media asset not found.');
    }
    createReadStream(abs).pipe(res);
  }
}
