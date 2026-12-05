import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { MediaStatus } from '@prisma/client';
import { createWriteStream, mkdirSync, existsSync } from 'node:fs';
import { join, extname } from 'node:path';
import { randomUUID } from 'node:crypto';
import { pipeline } from 'node:stream/promises';
import { PrismaService } from '../prisma/prisma.service';
import type { Env } from '../config/env.schema';
import { notFound, validation } from '../common/problems/problem';
import { omitNullish, toIso } from '../common/utils/omit-nullish';
import type { uploadMetaSchema } from './dto/media.schemas';
import type { z } from 'zod';

const MAGIC: Record<string, number[][]> = {
  'image/jpeg': [[0xff, 0xd8, 0xff]],
  'image/png': [[0x89, 0x50, 0x4e, 0x47]],
  'image/webp': [[0x52, 0x49, 0x46, 0x46]],
};

@Injectable()
export class MediaService {
  private readonly storageRoot: string;

  constructor(
    private readonly prisma: PrismaService,
    config: ConfigService<Env, true>,
  ) {
    this.storageRoot = config.get('STORAGE_LOCAL_PATH', { infer: true });
  }

  async createUpload(
    ownerUserId: string,
    meta: z.infer<typeof uploadMetaSchema>,
    buffer: Buffer,
  ) {
    if (!this.validateMagic(meta.contentType, buffer)) {
      throw validation([{ field: 'contentType', code: 'invalid_magic' }]);
    }
    const ext = extname(meta.filename) || '.bin';
    const rel = `/media/${randomUUID()}${ext}`;
    const abs = join(
      this.storageRoot,
      rel.replace(/^\//, '').replace(/\//g, '_'),
    );
    if (!existsSync(this.storageRoot)) {
      mkdirSync(this.storageRoot, { recursive: true });
    }
    await pipeline(function* () {
      yield buffer;
    }, createWriteStream(abs));

    const asset = await this.prisma.mediaAsset.create({
      data: {
        ownerUserId,
        contentType: meta.contentType,
        sizeBytes: buffer.length,
        path: rel,
        status: MediaStatus.ready,
      },
    });
    return omitNullish({
      id: asset.id,
      status: asset.status,
      assetPath: rel,
      createdAt: toIso(asset.createdAt),
    });
  }

  async getUpload(id: string, ownerUserId: string) {
    const asset = await this.prisma.mediaAsset.findUnique({ where: { id } });
    if (!asset || asset.ownerUserId !== ownerUserId) {
      throw notFound('Upload not found.');
    }
    return omitNullish({
      id: asset.id,
      status: asset.status,
      assetPath: asset.path,
      contentType: asset.contentType,
      sizeBytes: asset.sizeBytes,
    });
  }

  resolveAbsolutePath(mediaPath: string): string {
    return join(
      this.storageRoot,
      mediaPath.replace(/^\//, '').replace(/\//g, '_'),
    );
  }

  private validateMagic(contentType: string, buffer: Buffer): boolean {
    const patterns = MAGIC[contentType];
    if (!patterns) {
      return false;
    }
    return patterns.some((sig) => sig.every((byte, i) => buffer[i] === byte));
  }
}
