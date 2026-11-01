import { PrismaClient } from '@prisma/client';
import crypto from 'crypto';
import { hashPassword } from '../src/utils/security.js';

if (process.env.NODE_ENV === 'production') {
  throw new Error('Refusing to seed in production environment');
}

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding Capacity database for development testing...');

  const seededPasswordHash = await hashPassword(crypto.randomBytes(32).toString('hex'));

  // 1. Upsert default dev user with a guaranteed cryptographically secure passwordHash
  const user = await prisma.user.upsert({
    where: { email: 'adhd.warrior@capacity.app' },
    update: {
      passwordHash: seededPasswordHash
    },
    create: {
      email: 'adhd.warrior@capacity.app',
      name: 'Alex',
      passwordHash: seededPasswordHash,
      totalMentalRam: 32,
      xpPoints: 240,
      subscriptionTier: 'FREE',
      aiSparksRemaining: 50
    }
  });

  console.log('User created or retrieved with secure hash:', user.id);

  // Clear existing tasks for clean seed
  await prisma.task.deleteMany({
    where: { userId: user.id }
  });

  const today = new Date();
  
  const createDate = (hours: number, minutes: number = 0) => {
    const d = new Date(today);
    d.setHours(hours, minutes, 0, 0);
    return d;
  };

  // Seed tasks that demonstrate mechanics
  await prisma.task.createMany({
    data: [
      {
        userId: user.id,
        title: 'Drink 500ml water & take ADHD medication',
        startTime: createDate(8, 30),
        durationMinutes: 15,
        ramCost: 1,
        category: 'REST',
        isCompleted: true,
        isSurvivalTask: true
      },
      {
        userId: user.id,
        title: 'Morning brain dump & priority sorting',
        startTime: createDate(9, 0),
        durationMinutes: 30,
        ramCost: 2,
        category: 'ADMIN',
        isCompleted: false,
        isSurvivalTask: false
      },
      {
        userId: user.id,
        title: 'Deep Focus: Architecture & core logic build',
        startTime: createDate(9, 45),
        durationMinutes: 90,
        ramCost: 6,
        category: 'FOCUS',
        isCompleted: false,
        isSurvivalTask: false
      },
      {
        userId: user.id,
        title: 'Quick team check-in and alignment sync',
        startTime: createDate(11, 30),
        durationMinutes: 30,
        ramCost: 3,
        category: 'MEETINGS',
        isCompleted: false,
        isSurvivalTask: false
      },
      {
        userId: user.id,
        title: 'Sensory decompression lunch & quiet stroll',
        startTime: createDate(12, 15),
        durationMinutes: 45,
        ramCost: 1,
        category: 'REST',
        isCompleted: false,
        isSurvivalTask: true
      },
      {
        userId: user.id,
        title: 'Reply to client email regarding contract',
        startTime: null,
        durationMinutes: 20,
        ramCost: 2,
        category: 'ADMIN',
        isCompleted: false,
        isSurvivalTask: false
      },
      {
        userId: user.id,
        title: 'Order healthy pantry groceries online',
        startTime: null,
        durationMinutes: 15,
        ramCost: 1,
        category: 'ADMIN',
        isCompleted: false,
        isSurvivalTask: true
      },
      {
        userId: user.id,
        title: 'Refactor state store module',
        startTime: null,
        durationMinutes: 60,
        ramCost: 4,
        category: 'FOCUS',
        isCompleted: false,
        isSurvivalTask: false
      }
    ]
  });

  console.log('Seeding completed successfully!');
}

main()
  .catch((e) => {
    console.error('Seeding error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
