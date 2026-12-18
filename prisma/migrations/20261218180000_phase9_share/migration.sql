-- AlterTable
ALTER TABLE "diagram" ADD COLUMN "isPublic" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "shareId" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "diagram_shareId_key" ON "diagram"("shareId");
