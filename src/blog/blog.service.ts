import { Injectable } from '@nestjs/common';
import { BlogStatus, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { idOrSlugWhere, softDeleteActive } from '../common/prisma/lookup';
import {
  normalizeLookupId,
  omitNullish,
  toIso,
} from '../common/utils/omit-nullish';
import { conflict, notFound } from '../common/problems/problem';
import { skipTake, toPageEnvelope } from '../common/dto/pagination';
import { blogListQuerySchema } from './dto/blog.schemas';
import { articleInputSchema } from './dto/blog.schemas';

function mapPost(post: Prisma.BlogPostGetPayload<object>) {
  return omitNullish({
    id: post.id,
    slug: post.slug,
    title: post.titleFa,
    titleEn: post.titleEn,
    excerpt: post.excerptFa ?? undefined,
    body: post.bodyFa,
    coverImagePath: post.coverImagePath ?? undefined,
    categorySlug: post.categorySlug ?? undefined,
    tags: Array.isArray(post.tagsJson) ? (post.tagsJson as string[]) : [],
    status: post.status,
    publishedAt: post.publishedAt ? toIso(post.publishedAt) : undefined,
    viewCount: post.viewCount,
    version: post.version,
  });
}

@Injectable()
export class BlogService {
  constructor(private readonly prisma: PrismaService) {}

  async listPublic(rawQuery: unknown) {
    const query = blogListQuerySchema.parse(rawQuery);
    const { skip, take } = skipTake(query.page, query.pageSize);
    const where = {
      ...softDeleteActive,
      status: BlogStatus.published,
      ...(query.categorySlug ? { categorySlug: query.categorySlug } : {}),
    };
    const [items, total] = await Promise.all([
      this.prisma.blogPost.findMany({
        where,
        skip,
        take,
        orderBy: { publishedAt: 'desc' },
      }),
      this.prisma.blogPost.count({ where }),
    ]);
    return toPageEnvelope(
      items.map(mapPost),
      total,
      query.page,
      query.pageSize,
    );
  }

  async getPublic(idOrSlug: string) {
    const normalized = normalizeLookupId(idOrSlug);
    if (!normalized) {
      throw notFound('Post not found.');
    }
    const post = await this.prisma.blogPost.findFirst({
      where: {
        ...idOrSlugWhere(normalized),
        ...softDeleteActive,
        status: BlogStatus.published,
      },
    });
    if (!post) {
      throw notFound('Post not found.');
    }
    await this.prisma.blogPost.update({
      where: { id: post.id },
      data: { viewCount: { increment: 1 } },
    });
    return mapPost(post);
  }

  async adminList(rawQuery: unknown) {
    const query = blogListQuerySchema.parse(rawQuery);
    const { skip, take } = skipTake(query.page, query.pageSize);
    const where = { ...softDeleteActive };
    const [items, total] = await Promise.all([
      this.prisma.blogPost.findMany({
        where,
        skip,
        take,
        orderBy: { updatedAt: 'desc' },
      }),
      this.prisma.blogPost.count({ where }),
    ]);
    return toPageEnvelope(
      items.map(mapPost),
      total,
      query.page,
      query.pageSize,
    );
  }

  async adminGet(idOrSlug: string) {
    return mapPost(await this.findAny(idOrSlug));
  }

  async adminCreate(body: unknown) {
    const input = articleInputSchema.parse(body);
    await this.assertSlug(input.slug);
    const status = input.status ?? BlogStatus.draft;
    const post = await this.prisma.blogPost.create({
      data: {
        slug: input.slug.toLowerCase(),
        titleFa: input.titleFa,
        titleEn: input.titleEn,
        excerptFa: input.excerptFa,
        excerptEn: input.excerptEn,
        bodyFa: input.bodyFa,
        bodyEn: input.bodyEn,
        coverImagePath: input.coverImagePath,
        categorySlug: input.categorySlug,
        tagsJson: input.tagsJson ?? [],
        status,
        publishedAt: status === BlogStatus.published ? new Date() : null,
      },
    });
    return mapPost(post);
  }

  async adminUpdate(idOrSlug: string, body: unknown) {
    const input = articleInputSchema.parse(body);
    const existing = await this.findAny(idOrSlug);
    if (input.version != null && input.version !== existing.version) {
      throw conflict('Article version mismatch.');
    }
    const result = await this.prisma.blogPost.updateMany({
      where: { id: existing.id, version: existing.version },
      data: {
        slug: input.slug.toLowerCase(),
        titleFa: input.titleFa,
        titleEn: input.titleEn,
        excerptFa: input.excerptFa,
        excerptEn: input.excerptEn,
        bodyFa: input.bodyFa,
        bodyEn: input.bodyEn,
        coverImagePath: input.coverImagePath,
        categorySlug: input.categorySlug,
        tagsJson: input.tagsJson ?? [],
        status: input.status ?? existing.status,
        version: { increment: 1 },
      },
    });
    if (result.count === 0) {
      throw conflict('Article version mismatch.');
    }
    return mapPost(
      await this.prisma.blogPost.findUniqueOrThrow({
        where: { id: existing.id },
      }),
    );
  }

  async adminPublish(idOrSlug: string) {
    const existing = await this.findAny(idOrSlug);
    const post = await this.prisma.blogPost.update({
      where: { id: existing.id },
      data: {
        status: BlogStatus.published,
        publishedAt: existing.publishedAt ?? new Date(),
      },
    });
    return mapPost(post);
  }

  async adminDelete(idOrSlug: string) {
    const existing = await this.findAny(idOrSlug);
    await this.prisma.blogPost.update({
      where: { id: existing.id },
      data: { deletedAt: new Date(), status: BlogStatus.archived },
    });
  }

  private async findAny(idOrSlug: string) {
    const normalized = normalizeLookupId(idOrSlug);
    if (!normalized) {
      throw notFound('Post not found.');
    }
    const post = await this.prisma.blogPost.findFirst({
      where: { ...idOrSlugWhere(normalized), ...softDeleteActive },
    });
    if (!post) {
      throw notFound('Post not found.');
    }
    return post;
  }

  private async assertSlug(slug: string) {
    const existing = await this.prisma.blogPost.findFirst({
      where: { slug: slug.toLowerCase() },
    });
    if (existing) {
      throw conflict('Article slug exists.');
    }
  }
}
