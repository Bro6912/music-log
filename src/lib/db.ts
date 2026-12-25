import { PrismaClient } from '@/generated/prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined
}

function createPrismaClient(): PrismaClient {
  const connectionString =
    process.env.DATABASE_URL_POOLED ?? process.env.DATABASE_URL

  if (!connectionString) {
    throw new Error('DATABASE_URL is required to connect to PostgreSQL')
  }

  const adapter = new PrismaPg({ connectionString })

  return new PrismaClient({ adapter, log: ['error'] })
}

export const db = globalForPrisma.prisma ?? createPrismaClient()

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = db

export default db
