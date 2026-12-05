import { Injectable } from '@nestjs/common';
import { Prisma, ShelterStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { idOrSlugWhere, softDeleteActive } from '../common/prisma/lookup';
import {
  normalizeLookupId,
  omitNullish,
  toIso,
} from '../common/utils/omit-nullish';
import { conflict, notFound, validation } from '../common/problems/problem';
import { skipTake, toPageEnvelope } from '../common/dto/pagination';
import {
  assertOwnOrAdmin,
  requireProviderId,
  type OwnershipActor,
} from '../common/ownership/ownership';
import type { AccessClaims } from '../auth/services/token.service';
import type { ShelterInput } from './dto/shelters.schemas';
import { shelterListQuerySchema } from './dto/shelters.schemas';
import { mapPetCard } from '../pets/pets.mapper';

const shelterInclude = { provider: true } satisfies Prisma.ShelterInclude;

function mapShelter(
  shelter: Prisma.ShelterGetPayload<{ include: typeof shelterInclude }>,
) {
  return omitNullish({
    id: shelter.id,
    slug: shelter.slug,
    name: shelter.nameFa,
    nameEn: shelter.nameEn,
    description: shelter.descriptionFa,
    status: shelter.status,
    citySlug: shelter.citySlug ?? undefined,
    coverImagePath: shelter.coverImagePath ?? undefined,
    verification: shelter.verification,
    rating: shelter.ratingAverage || undefined,
    ratingCount: shelter.ratingCount || undefined,
    version: shelter.version,
    createdAt: toIso(shelter.createdAt),
  });
}

@Injectable()
export class SheltersService {
  constructor(private readonly prisma: PrismaService) {}

  async listPublic(rawQuery: unknown) {
    const query = shelterListQuerySchema.parse(rawQuery);
    const { skip, take } = skipTake(query.page, query.pageSize);
    const where: Prisma.ShelterWhereInput = {
      ...softDeleteActive,
      status: ShelterStatus.active,
      ...(query.citySlug ? { citySlug: query.citySlug } : {}),
      ...(query.q
        ? { nameFa: { contains: query.q, mode: 'insensitive' } }
        : {}),
    };
    const [items, total] = await Promise.all([
      this.prisma.shelter.findMany({
        where,
        include: shelterInclude,
        skip,
        take,
        orderBy: { nameFa: 'asc' },
      }),
      this.prisma.shelter.count({ where }),
    ]);
    return toPageEnvelope(
      items.map(mapShelter),
      total,
      query.page,
      query.pageSize,
    );
  }

  async getPublic(idOrSlug: string) {
    const shelter = await this.findActiveByLookup(idOrSlug);
    await this.prisma.shelter.update({
      where: { id: shelter.id },
      data: { viewCount: { increment: 1 } },
    });
    return mapShelter(shelter);
  }

  async listPetsPublic(idOrSlug: string, rawQuery: unknown) {
    const shelter = await this.findActiveByLookup(idOrSlug);
    const query = shelterListQuerySchema.parse(rawQuery);
    const { skip, take } = skipTake(query.page, query.pageSize);
    const where = { shelterId: shelter.id, ...softDeleteActive };
    const [pets, total] = await Promise.all([
      this.prisma.pet.findMany({
        where,
        include: { provider: true, shelter: true },
        skip,
        take,
        orderBy: { listedAt: 'desc' },
      }),
      this.prisma.pet.count({ where }),
    ]);
    return toPageEnvelope(
      pets.map(mapPetCard),
      total,
      query.page,
      query.pageSize,
    );
  }

  async meList(auth: AccessClaims, rawQuery: unknown) {
    const providerId = requireProviderId(auth);
    const query = shelterListQuerySchema.parse(rawQuery);
    const { skip, take } = skipTake(query.page, query.pageSize);
    const where = { providerId, ...softDeleteActive };
    const [items, total] = await Promise.all([
      this.prisma.shelter.findMany({
        where,
        include: shelterInclude,
        skip,
        take,
      }),
      this.prisma.shelter.count({ where }),
    ]);
    return toPageEnvelope(
      items.map(mapShelter),
      total,
      query.page,
      query.pageSize,
    );
  }

  async meGet(auth: AccessClaims, idOrSlug: string) {
    return mapShelter(await this.findOwnedByLookup(auth, idOrSlug));
  }

  async meUpdate(auth: OwnershipActor, idOrSlug: string, input: ShelterInput) {
    const existing = await this.findOwnedByLookup(auth, idOrSlug);
    if (input.version != null && input.version !== existing.version) {
      throw conflict('Shelter version mismatch.');
    }
    const result = await this.prisma.shelter.updateMany({
      where: { id: existing.id, version: existing.version },
      data: {
        slug: input.slug.toLowerCase(),
        nameFa: input.nameFa,
        nameEn: input.nameEn,
        descriptionFa: input.descriptionFa,
        descriptionEn: input.descriptionEn,
        status: input.status ?? existing.status,
        citySlug: input.citySlug,
        coverImagePath: input.coverImagePath,
        galleryJson: input.galleryJson ?? [],
        contactJson: (input.contactJson ?? {}) as Prisma.InputJsonValue,
        locationJson: (input.locationJson ?? {}) as Prisma.InputJsonValue,
        version: { increment: 1 },
      },
    });
    if (result.count === 0) {
      throw conflict('Shelter version mismatch.');
    }
    return mapShelter(
      await this.prisma.shelter.findUniqueOrThrow({
        where: { id: existing.id },
        include: shelterInclude,
      }),
    );
  }

  async meDelete(auth: OwnershipActor, idOrSlug: string) {
    const existing = await this.findOwnedByLookup(auth, idOrSlug);
    await this.prisma.shelter.update({
      where: { id: existing.id },
      data: { deletedAt: new Date() },
    });
  }

  async adminList(rawQuery: unknown) {
    const query = shelterListQuerySchema.parse(rawQuery);
    const { skip, take } = skipTake(query.page, query.pageSize);
    const where = { ...softDeleteActive };
    const [items, total] = await Promise.all([
      this.prisma.shelter.findMany({
        where,
        include: shelterInclude,
        skip,
        take,
      }),
      this.prisma.shelter.count({ where }),
    ]);
    return toPageEnvelope(
      items.map(mapShelter),
      total,
      query.page,
      query.pageSize,
    );
  }

  async adminGet(idOrSlug: string) {
    return mapShelter(await this.findAnyByLookup(idOrSlug));
  }

  async adminCreate(input: ShelterInput & { providerId: string }) {
    const provider = await this.prisma.provider.findUnique({
      where: { id: input.providerId },
    });
    if (!provider) {
      throw validation([{ field: 'providerId', code: 'not_found' }]);
    }
    await this.assertSlugAvailable(input.slug);
    const shelter = await this.prisma.shelter.create({
      data: {
        providerId: input.providerId,
        slug: input.slug.toLowerCase(),
        nameFa: input.nameFa,
        nameEn: input.nameEn,
        descriptionFa: input.descriptionFa,
        descriptionEn: input.descriptionEn,
        status: input.status ?? ShelterStatus.pending_review,
        citySlug: input.citySlug,
        coverImagePath: input.coverImagePath,
        galleryJson: input.galleryJson ?? [],
        contactJson: (input.contactJson ?? {}) as Prisma.InputJsonValue,
        locationJson: (input.locationJson ?? {}) as Prisma.InputJsonValue,
      },
      include: shelterInclude,
    });
    return mapShelter(shelter);
  }

  async adminUpdate(idOrSlug: string, input: ShelterInput) {
    const existing = await this.findAnyByLookup(idOrSlug);
    const authStub: OwnershipActor = {
      role: 'admin',
      userId: '',
      providerId: existing.providerId,
    };
    return this.meUpdate(authStub, existing.id, input);
  }

  async adminDelete(idOrSlug: string) {
    const existing = await this.findAnyByLookup(idOrSlug);
    const authStub: OwnershipActor = {
      role: 'admin',
      userId: '',
      providerId: existing.providerId,
    };
    await this.meDelete(authStub, existing.id);
  }

  private async findActiveByLookup(idOrSlug: string) {
    const shelter = await this.findAnyByLookup(idOrSlug);
    if (shelter.status !== ShelterStatus.active) {
      throw notFound('Shelter not found.');
    }
    return shelter;
  }

  private async findAnyByLookup(idOrSlug: string) {
    const normalized = normalizeLookupId(idOrSlug);
    if (!normalized) {
      throw notFound('Shelter not found.');
    }
    const shelter = await this.prisma.shelter.findFirst({
      where: { ...idOrSlugWhere(normalized), ...softDeleteActive },
      include: shelterInclude,
    });
    if (!shelter) {
      throw notFound('Shelter not found.');
    }
    return shelter;
  }

  private async findOwnedByLookup(auth: OwnershipActor, idOrSlug: string) {
    const shelter = await this.findAnyByLookup(idOrSlug);
    assertOwnOrAdmin(auth, { providerId: shelter.providerId });
    return shelter;
  }

  private async assertSlugAvailable(slug: string) {
    const existing = await this.prisma.shelter.findFirst({
      where: { slug: slug.toLowerCase() },
    });
    if (existing) {
      throw conflict('Shelter slug already exists.');
    }
  }
}
