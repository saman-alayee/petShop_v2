ALTER TABLE "User"
  ALTER COLUMN "email" DROP NOT NULL,
  ALTER COLUMN "emailNormalized" DROP NOT NULL,
  ALTER COLUMN "name" SET DEFAULT '',
  ADD COLUMN "firstName" TEXT,
  ADD COLUMN "lastName" TEXT,
  ADD COLUMN "profileEmail" TEXT,
  ADD COLUMN "address" TEXT;
