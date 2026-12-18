import { PrismaClient } from '@prisma/client';

const DB_TIMEOUT_MS = 750;

const FORMAT_MAP = {
  huff: 'HUFF',
  Huffman: 'HUFF',
  lz78: 'LZ78',
  LZ78: 'LZ78',
  hlz: 'HLZ',
  'Huffman-LZ78 Hybrid': 'HLZ',
};

export function toPrismaFormat(value) {
  if (typeof value !== 'string') {
    return null;
  }
  return FORMAT_MAP[value] ?? null;
}

/**
 * Creates a fail-safe stats recorder that writes Operation rows to PostgreSQL via Prisma 6.
 * Database errors or timeouts never propagate to callers.
 */
export function createStatsRecorder({
  databaseUrl = process.env.DATABASE_URL,
  client = null,
} = {}) {
  let prismaClient = client;
  let initFailed = false;

  function getClient() {
    if (prismaClient) {
      return prismaClient;
    }
    if (initFailed || !databaseUrl) {
      return null;
    }
    try {
      prismaClient = new PrismaClient({
        datasources: {
          db: { url: databaseUrl },
        },
      });
      return prismaClient;
    } catch {
      initFailed = true;
      return null;
    }
  }

  return {
    async recordOperation({
      kind,
      format = null,
      inputBytes,
      outputBytes = null,
      durationMs,
      success,
      errorCode = null,
    }) {
      const db = getClient();
      if (!db) {
        return { recorded: false };
      }

      const data = {
        kind,
        format: toPrismaFormat(format),
        inputBytes,
        outputBytes,
        durationMs: Math.max(1, Math.round(durationMs)),
        success: Boolean(success),
        errorCode: errorCode ?? null,
      };

      let timeoutId;
      try {
        await Promise.race([
          db.operation.create({ data }),
          new Promise((_, reject) => {
            timeoutId = setTimeout(() => reject(new Error('DB stats timeout')), DB_TIMEOUT_MS);
          }),
        ]);
        return { recorded: true };
      } catch {
        return { recorded: false };
      } finally {
        clearTimeout(timeoutId);
      }
    },

    async disconnect() {
      if (prismaClient?.$disconnect) {
        await prismaClient.$disconnect().catch(() => {});
      }
    },
  };
}
