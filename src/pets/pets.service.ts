import { Injectable } from '@nestjs/common';
import { PetKind, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { idOrSlugWhere, softDeleteActive } from '../common/prisma/lookup';
import { normalizeLookupId } from '../common/utils/omit-nullish';
import { conflict, notFound, validation } from '../common/problems/problem';
import { skipTake, toPageEnvelope } from '../common/dto/pagination';
import {
  assertOwnOrAdmin,
  requireProviderId,
  type OwnershipActor,
} from '../common/ownership/ownership';
import type { AccessClaims } from '../auth/services/token.service';
import { mapPetCard, mapPetDetail } from './pets.mapper';
import type { PetInput } from './dto/pets.schemas';
import { petListQuerySchema } from './dto/pets.schemas';

const petInclude = {
  provider: true,
  shelter: true,
} satisfies Prisma.PetInclude;

@Injectable()
export class PetsService {
  constructor(private readonly prisma: PrismaService) {}

  async listPublic(rawQuery: unknown) {
    const query = petListQuerySchema.parse(rawQuery);
    const { skip, take } = skipTake(query.page, query.pageSize);
    const where: Prisma.PetWhereInput = {
      ...softDeleteActive,
      saleStatus:
        query.kind === PetKind.sale
          ? { in: ['available', 'reserved'] }
          : undefined,
      adoptionStatus:
        query.kind === PetKind.adoption
          ? {
              in: ['available', 'application_review', 'home_visit', 'reserved'],
            }
          : undefined,
      ...(query.kind ? { kind: query.kind } : {}),
      ...(query.species ? { species: query.species } : {}),
      ...(query.shelterId ? { shelterId: query.shelterId } : {}),
      ...(query.q
        ? {
            OR: [
              { nameFa: { contains: query.q, mode: 'insensitive' } },
              { slug: { contains: query.q, mode: 'insensitive' } },
            ],
          }
        : {}),
    };
    const [items, total] = await Promise.all([
      this.prisma.pet.findMany({
        where,
        include: petInclude,
        skip,
        take,
        orderBy: { listedAt: 'desc' },
      }),
      this.prisma.pet.count({ where }),
    ]);
    return toPageEnvelope(
      items.map(mapPetCard),
      total,
      query.page,
      query.pageSize,
    );
  }

  async getPublic(idOrSlug: string) {
    const pet = await this.findPublicByLookup(idOrSlug);
    await this.prisma.pet.update({
      where: { id: pet.id },
      data: { viewCount: { increment: 1 } },
    });
    return mapPetDetail(pet);
  }

  async meList(auth: AccessClaims, rawQuery: unknown) {
    const providerId = requireProviderId(auth);
    const query = petListQuerySchema.parse(rawQuery);
    const { skip, take } = skipTake(query.page, query.pageSize);
    const where: Prisma.PetWhereInput = {
      providerId,
      ...softDeleteActive,
      ...(query.kind ? { kind: query.kind } : {}),
    };
    const [items, total] = await Promise.all([
      this.prisma.pet.findMany({
        where,
        include: petInclude,
        skip,
        take,
        orderBy: { updatedAt: 'desc' },
      }),
      this.prisma.pet.count({ where }),
    ]);
    return toPageEnvelope(
      items.map(mapPetDetail),
      total,
      query.page,
      query.pageSize,
    );
  }

  async meGet(auth: AccessClaims, idOrSlug: string) {
    return mapPetDetail(await this.findOwnedByLookup(auth, idOrSlug));
  }

  async meCreate(auth: AccessClaims, input: PetInput) {
    const providerId = requireProviderId(auth);
    return mapPetDetail(await this.createPet(providerId, input));
  }

  async meUpdate(auth: OwnershipActor, idOrSlug: string, input: PetInput) {
    const existing = await this.findOwnedByLookup(auth, idOrSlug);
    if (input.version != null && input.version !== existing.version) {
      throw conflict('Pet version mismatch.');
    }
    if (input.slug.toLowerCase() !== existing.slug) {
      await this.assertSlugAvailable(input.slug, existing.id);
    }
    const data = this.buildPetData(input);
    const result = await this.prisma.pet.updateMany({
      where: { id: existing.id, version: existing.version },
      data: { ...data, version: { increment: 1 } },
    });
    if (result.count === 0) {
      throw conflict('Pet version mismatch.');
    }
    return mapPetDetail(
      await this.prisma.pet.findUniqueOrThrow({
        where: { id: existing.id },
        include: petInclude,
      }),
    );
  }

  async meDelete(auth: OwnershipActor, idOrSlug: string) {
    const existing = await this.findOwnedByLookup(auth, idOrSlug);
    await this.prisma.pet.update({
      where: { id: existing.id },
      data: { deletedAt: new Date() },
    });
  }

  async adminList(rawQuery: unknown) {
    const query = petListQuerySchema.parse(rawQuery);
    const { skip, take } = skipTake(query.page, query.pageSize);
    const where: Prisma.PetWhereInput = {
      ...softDeleteActive,
      ...(query.kind ? { kind: query.kind } : {}),
    };
    const [items, total] = await Promise.all([
      this.prisma.pet.findMany({
        where,
        include: petInclude,
        skip,
        take,
        orderBy: { updatedAt: 'desc' },
      }),
      this.prisma.pet.count({ where }),
    ]);
    return toPageEnvelope(
      items.map(mapPetDetail),
      total,
      query.page,
      query.pageSize,
    );
  }

  async adminGet(idOrSlug: string) {
    return mapPetDetail(await this.findAnyByLookup(idOrSlug));
  }

  async adminCreate(input: PetInput & { providerId: string }) {
    const provider = await this.prisma.provider.findUnique({
      where: { id: input.providerId },
    });
    if (!provider) {
      throw validation([{ field: 'providerId', code: 'not_found' }]);
    }
    return mapPetDetail(await this.createPet(input.providerId, input));
  }

  async adminUpdate(idOrSlug: string, input: PetInput) {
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

  private async createPet(providerId: string, input: PetInput) {
    await this.assertSlugAvailable(input.slug);
    if (input.shelterId) {
      const shelter = await this.prisma.shelter.findFirst({
        where: { id: input.shelterId, providerId, deletedAt: null },
      });
      if (!shelter) {
        throw validation([{ field: 'shelterId', code: 'invalid' }]);
      }
    }
    return this.prisma.pet.create({
      data: {
        providerId,
        ...this.buildPetData(input),
        slug: input.slug.toLowerCase(),
        listedAt: new Date(),
      },
      include: petInclude,
    });
  }

  private buildPetData(
    input: PetInput,
  ): Omit<Prisma.PetUncheckedCreateInput, 'providerId' | 'slug'> {
    const base = {
      kind: input.kind,
      nameFa: input.nameFa,
      nameEn: input.nameEn,
      species: input.species,
      breedFa: input.breedFa,
      breedEn: input.breedEn,
      sex: input.sex,
      ageMonths: input.ageMonths,
      descriptionFa: input.descriptionFa,
      descriptionEn: input.descriptionEn,
      shelterId: input.shelterId,
      coverImagePath: input.coverImagePath,
      imagesJson: input.imagesJson ?? [],
      healthJson: (input.healthJson ?? {}) as Prisma.InputJsonValue,
    };
    if (input.kind === PetKind.sale) {
      return {
        ...base,
        priceToman: input.priceToman,
        saleStatus: input.saleStatus ?? 'available',
        adoptionStatus: null,
      };
    }
    return {
      ...base,
      adoptionStatus: input.adoptionStatus ?? 'available',
      saleStatus: null,
      priceToman: null,
    };
  }

  private async findPublicByLookup(idOrSlug: string) {
    const normalized = normalizeLookupId(idOrSlug);
    if (!normalized) {
      throw notFound('Pet not found.');
    }
    const pet = await this.prisma.pet.findFirst({
      where: { ...idOrSlugWhere(normalized), ...softDeleteActive },
      include: petInclude,
    });
    if (!pet) {
      throw notFound('Pet not found.');
    }
    return pet;
  }

  private async findAnyByLookup(idOrSlug: string) {
    const normalized = normalizeLookupId(idOrSlug);
    if (!normalized) {
      throw notFound('Pet not found.');
    }
    const pet = await this.prisma.pet.findFirst({
      where: { ...idOrSlugWhere(normalized), ...softDeleteActive },
      include: petInclude,
    });
    if (!pet) {
      throw notFound('Pet not found.');
    }
    return pet;
  }

  private async findOwnedByLookup(auth: OwnershipActor, idOrSlug: string) {
    const pet = await this.findAnyByLookup(idOrSlug);
    assertOwnOrAdmin(auth, { providerId: pet.providerId });
    return pet;
  }

  private async assertSlugAvailable(slug: string, excludeId?: string) {
    const existing = await this.prisma.pet.findFirst({
      where: {
        slug: slug.toLowerCase(),
        ...(excludeId ? { NOT: { id: excludeId } } : {}),
      },
    });
    if (existing) {
      throw conflict('Pet slug already exists.');
    }
  }
}
