import {
  AccountStatus,
  BlogStatus,
  OrderStatus,
  PetKind,
  PrismaClient,
  ProductStatus,
  ProviderKind,
  Role,
  SaleListingStatus,
  ShelterStatus,
} from '@prisma/client';
import * as argon2 from 'argon2';
import { ROLE_PERMISSION_CEILING } from '../src/common/permissions/catalog';

const prisma = new PrismaClient();

async function hash(password: string): Promise<string> {
  return argon2.hash(password, {
    type: argon2.argon2id,
    memoryCost: 19_456,
    timeCost: 2,
    parallelism: 1,
  });
}

async function upsertUser(input: {
  id: string;
  email: string;
  name: string;
  role: Role;
  providerId?: string;
  password: string;
}) {
  const emailNormalized = input.email.toLowerCase();
  const passwordHash = await hash(input.password);
  return prisma.user.upsert({
    where: { emailNormalized },
    create: {
      id: input.id,
      email: input.email,
      emailNormalized,
      name: input.name,
      role: input.role,
      status: AccountStatus.active,
      providerId: input.providerId,
      passwordHash,
      emailVerifiedAt: new Date(),
    },
    update: {
      name: input.name,
      role: input.role,
      providerId: input.providerId,
      passwordHash,
      status: AccountStatus.active,
    },
  });
}

async function grantRoleCeiling(userId: string, role: Role) {
  const perms = [...ROLE_PERMISSION_CEILING[role]];
  for (const permission of perms) {
    await prisma.userPermission.upsert({
      where: { userId_permission: { userId, permission } },
      create: { userId, permission },
      update: {},
    });
  }
}

async function main() {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Refusing to run seed in production.');
  }

  const sellerProvider = await prisma.provider.upsert({
    where: { id: 'p_seller_1' },
    create: { id: 'p_seller_1', kind: ProviderKind.seller, displayName: 'Sara Pet Supplies' },
    update: { displayName: 'Sara Pet Supplies' },
  });
  const listerProvider = await prisma.provider.upsert({
    where: { id: 'p_lister_1' },
    create: { id: 'p_lister_1', kind: ProviderKind.pet_lister, displayName: 'Reza Breeders' },
    update: { displayName: 'Reza Breeders' },
  });
  const shelterProvider = await prisma.provider.upsert({
    where: { id: 'p_shelter_1' },
    create: {
      id: 'p_shelter_1',
      kind: ProviderKind.shelter_operator,
      displayName: 'Tehran Animal Shelter',
    },
    update: { displayName: 'Tehran Animal Shelter' },
  });

  const password = 'correct-horse-battery-staple';

  const admin = await upsertUser({
    id: 'u_admin',
    email: 'admin@pet.local',
    name: 'Admin User',
    role: Role.admin,
    password,
  });
  const seller = await upsertUser({
    id: 'u_seller',
    email: 'seller@pet.local',
    name: 'Sara Seller',
    role: Role.seller,
    providerId: sellerProvider.id,
    password,
  });
  const lister = await upsertUser({
    id: 'u_lister',
    email: 'lister@pet.local',
    name: 'Reza Lister',
    role: Role.pet_lister,
    providerId: listerProvider.id,
    password,
  });
  const shelterOp = await upsertUser({
    id: 'u_shelter',
    email: 'shelter@pet.local',
    name: 'Neda Operator',
    role: Role.shelter_operator,
    providerId: shelterProvider.id,
    password,
  });
  const customer = await upsertUser({
    id: 'u_customer',
    email: 'customer@pet.local',
    name: 'Ali Customer',
    role: Role.customer,
    password,
  });

  await grantRoleCeiling(admin.id, Role.admin);
  await grantRoleCeiling(seller.id, Role.seller);
  await grantRoleCeiling(lister.id, Role.pet_lister);
  await grantRoleCeiling(shelterOp.id, Role.shelter_operator);

  await prisma.wallet.upsert({
    where: { providerId: sellerProvider.id },
    create: { providerId: sellerProvider.id, balanceToman: 1_500_000, reservedToman: 0 },
    update: { balanceToman: 1_500_000 },
  });

  const category = await prisma.category.upsert({
    where: { slug: 'dog-food' },
    create: {
      slug: 'dog-food',
      nameFa: 'غذای سگ',
      nameEn: 'Dog Food',
      descriptionFa: 'انواع غذای خشک و تر سگ',
      descriptionEn: 'Dry and wet dog food',
      sortOrder: 1,
    },
    update: {},
  });

  const product = await prisma.product.upsert({
    where: { slug: 'premium-dog-kibble' },
    create: {
      slug: 'premium-dog-kibble',
      providerId: sellerProvider.id,
      categoryId: category.id,
      titleFa: 'غذای خشک ممتاز سگ',
      titleEn: 'Premium Dog Kibble',
      descriptionFa: 'فرمول کامل برای سگ‌های بالغ',
      descriptionEn: 'Complete formula for adult dogs',
      status: ProductStatus.published,
      coverImagePath: '/media/seed/dog-food.jpg',
      listedAt: new Date(),
      variants: {
        create: [
          {
            sku: 'PDK-2KG',
            labelEn: '2kg',
            labelFa: '۲ کیلو',
            priceToman: 450_000,
            oldPriceToman: 520_000,
            stock: 40,
            isDefault: true,
          },
          {
            sku: 'PDK-5KG',
            labelEn: '5kg',
            labelFa: '۵ کیلو',
            priceToman: 980_000,
            stock: 20,
            isDefault: false,
          },
        ],
      },
    },
    update: { status: ProductStatus.published },
    include: { variants: true },
  });

  const shelter = await prisma.shelter.upsert({
    where: { slug: 'tehran-animal-shelter' },
    create: {
      slug: 'tehran-animal-shelter',
      providerId: shelterProvider.id,
      nameFa: 'پناهگاه حیوانات تهران',
      nameEn: 'Tehran Animal Shelter',
      descriptionFa: 'پذیرش و واگذاری مسئولانه',
      descriptionEn: 'Responsible intake and adoption',
      status: ShelterStatus.active,
      citySlug: 'tehran',
      coverImagePath: '/media/seed/shelter.jpg',
    },
    update: { status: ShelterStatus.active },
  });

  await prisma.pet.upsert({
    where: { slug: 'luna-persian-cat' },
    create: {
      slug: 'luna-persian-cat',
      providerId: listerProvider.id,
      kind: PetKind.sale,
      nameFa: 'لونا',
      nameEn: 'Luna',
      species: 'cat',
      breedFa: 'پرشین',
      breedEn: 'Persian',
      descriptionFa: 'گربه پرشین آرام و سالم',
      descriptionEn: 'Calm and healthy Persian cat',
      saleStatus: SaleListingStatus.available,
      priceToman: 12_000_000,
      coverImagePath: '/media/seed/luna.jpg',
      listedAt: new Date(),
    },
    update: {},
  });

  await prisma.pet.upsert({
    where: { slug: 'buddy-mixed-dog' },
    create: {
      slug: 'buddy-mixed-dog',
      providerId: shelterProvider.id,
      shelterId: shelter.id,
      kind: PetKind.adoption,
      nameFa: 'بادی',
      nameEn: 'Buddy',
      species: 'dog',
      breedFa: 'مخلوط',
      breedEn: 'Mixed',
      descriptionFa: 'آماده فرزندخواندگی',
      descriptionEn: 'Ready for adoption',
      adoptionStatus: 'available',
      coverImagePath: '/media/seed/buddy.jpg',
      listedAt: new Date(),
    },
    update: {},
  });

  await prisma.blogPost.upsert({
    where: { slug: 'caring-for-new-puppies' },
    create: {
      slug: 'caring-for-new-puppies',
      titleFa: 'مراقبت از توله سگ',
      titleEn: 'Caring for New Puppies',
      excerptFa: 'راهنمای هفته اول',
      excerptEn: 'First-week guide',
      bodyFa: 'توله سگ‌ها به تغذیه منظم، گرما و معاینه دامپزشکی نیاز دارند.',
      bodyEn: 'Puppies need regular feeding, warmth, and a vet check.',
      status: BlogStatus.published,
      authorName: 'Admin User',
      categorySlug: 'care',
      publishedAt: new Date(),
      coverImagePath: '/media/seed/blog-puppy.jpg',
    },
    update: { status: BlogStatus.published },
  });

  const variant = product.variants[0];
  if (variant) {
    const existingOrder = await prisma.order.findFirst({
      where: { sellerProviderId: sellerProvider.id, status: OrderStatus.pending },
    });
    if (!existingOrder) {
      await prisma.order.create({
        data: {
          sellerProviderId: sellerProvider.id,
          buyerUserId: customer.id,
          status: OrderStatus.pending,
          subtotalToman: variant.priceToman,
          commissionRateBps: 800,
          commissionToman: Math.floor((variant.priceToman * 800) / 10_000),
          totalToman: variant.priceToman,
          items: {
            create: [
              {
                productId: product.id,
                variantId: variant.id,
                titleSnapshot: product.titleEn,
                unitPriceToman: variant.priceToman,
                quantity: 1,
                lineTotalToman: variant.priceToman,
              },
            ],
          },
          statusHistory: {
            create: [{ toStatus: OrderStatus.pending, actorUserId: customer.id }],
          },
        },
      });
    }
  }

  // eslint-disable-next-line no-console
  console.log(`
Seed complete (dev credentials — do not use in production):
  admin@pet.local / ${password}
  seller@pet.local / ${password}
  lister@pet.local / ${password}
  shelter@pet.local / ${password}
  customer@pet.local / ${password}
`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
