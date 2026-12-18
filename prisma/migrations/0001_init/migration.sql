-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "Kind" AS ENUM ('COMPRESS', 'DECOMPRESS');

-- CreateEnum
CREATE TYPE "Format" AS ENUM ('HUFF', 'LZ78', 'HLZ');

-- CreateTable
CREATE TABLE "Operation" (
    "id" SERIAL NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "kind" "Kind" NOT NULL,
    "format" "Format",
    "inputBytes" INTEGER NOT NULL,
    "outputBytes" INTEGER,
    "durationMs" INTEGER NOT NULL,
    "success" BOOLEAN NOT NULL,
    "errorCode" TEXT,

    CONSTRAINT "Operation_pkey" PRIMARY KEY ("id")
);

