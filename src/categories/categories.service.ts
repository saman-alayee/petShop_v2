import { Injectable } from '@nestjs/common';
import {
  BlogStatus,
  PetKind,
  ProductStatus,
  ShelterStatus,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { softDeleteActive } from '../common/prisma/lookup';

const PET_SPECIES_SEED = [
  'dog',
  'cat',
  'bird',
  'fish',
  'rodent',
  'reptile',
] as const;

@Injectable()
export class CategoriesService {
  constructor(private readonly prisma: PrismaService) {}

  async listProductCategories() {
    const categories = await this.prisma.category.findMany({
      orderBy: { sortOrder: 'asc' },
    });
    const counts = await this.prisma.product.groupBy({
      by: ['categoryId'],
      where: {
        ...softDeleteActive,
        status: ProductStatus.published,
        categoryId: { not: null },
      },
      _count: { _all: true },
    });
    const countMap = new Map(counts.map((c) => [c.categoryId, c._count._all]));
    return categories.map((c) => ({
      id: c.id,
      slug: c.slug,
      name: c.nameFa,
      count: countMap.get(c.id) ?? 0,
    }));
  }

  async listSpeciesFacets() {
    const tallies = await this.prisma.pet.groupBy({
      by: ['species'],
      where: { ...softDeleteActive, kind: PetKind.sale },
      _count: { _all: true },
    });
    const map = new Map(
      tallies.map((t) => [t.species.toLowerCase(), t._count._all]),
    );
    return PET_SPECIES_SEED.map((slug) => ({
      slug,
      count: map.get(slug) ?? 0,
    }));
  }

  async listCities() {
    const tallies = await this.prisma.shelter.groupBy({
      by: ['citySlug'],
      where: {
        ...softDeleteActive,
        status: ShelterStatus.active,
        citySlug: { not: null },
      },
      _count: { _all: true },
    });
    return tallies
      .filter((t) => t.citySlug)
      .map((t) => ({ city: t.citySlug as string, count: t._count._all }))
      .sort((a, b) => a.city.localeCompare(b.city));
  }

  async listBlogCategories() {
    const posts = await this.prisma.blogPost.groupBy({
      by: ['categorySlug'],
      where: {
        ...softDeleteActive,
        status: BlogStatus.published,
        categorySlug: { not: null },
      },
      _count: { _all: true },
    });
    return posts
      .filter((p) => p.categorySlug)
      .map((p) => ({ slug: p.categorySlug as string, count: p._count._all }));
  }
}
