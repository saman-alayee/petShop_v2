import type { Pet, Provider, Shelter } from '@prisma/client';
import { PetKind } from '@prisma/client';
import { omitNullish, toIso } from '../common/utils/omit-nullish';

type PetWithRelations = Pet & { provider: Provider; shelter: Shelter | null };

export function mapPetCard(pet: PetWithRelations) {
  return omitNullish({
    id: pet.id,
    slug: pet.slug,
    href:
      pet.kind === PetKind.sale
        ? `/Pets/Sale/${pet.slug}`
        : `/Pets/Adoption/${pet.slug}`,
    title: pet.nameFa,
    imageSrc: pet.coverImagePath ?? undefined,
    species: pet.species,
    kind: pet.kind,
    price:
      pet.kind === PetKind.sale ? (pet.priceToman ?? undefined) : undefined,
    saleStatus: pet.saleStatus ?? undefined,
    adoptionStatus: pet.adoptionStatus ?? undefined,
    shelterId: pet.shelterId ?? undefined,
  });
}

export function mapPetDetail(pet: PetWithRelations) {
  const base = omitNullish({
    id: pet.id,
    slug: pet.slug,
    kind: pet.kind,
    name: pet.nameFa,
    nameEn: pet.nameEn,
    species: pet.species,
    breed: pet.breedFa ?? undefined,
    sex: pet.sex ?? undefined,
    ageMonths: pet.ageMonths ?? undefined,
    description: pet.descriptionFa,
    descriptionEn: pet.descriptionEn,
    coverImagePath: pet.coverImagePath ?? undefined,
    images: Array.isArray(pet.imagesJson) ? (pet.imagesJson as string[]) : [],
    provider: { id: pet.provider.id, name: pet.provider.displayName },
    shelter: pet.shelter
      ? { id: pet.shelter.id, slug: pet.shelter.slug, name: pet.shelter.nameFa }
      : undefined,
    listedAt: pet.listedAt ? toIso(pet.listedAt) : undefined,
    version: pet.version,
    viewCount: pet.viewCount,
    favoriteCount: pet.favoriteCount,
  });
  if (pet.kind === PetKind.sale) {
    return {
      ...base,
      priceToman: pet.priceToman ?? 0,
      saleStatus: pet.saleStatus ?? undefined,
    };
  }
  return {
    ...base,
    adoptionStatus: pet.adoptionStatus ?? undefined,
  };
}
