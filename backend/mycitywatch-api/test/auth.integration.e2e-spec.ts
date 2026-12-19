import { INestApplication, UnauthorizedException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { createHash, randomUUID } from 'crypto';
import { AppModule } from '../src/app.module';
import { AuthService } from '../src/auth/auth.service';
import { PrismaService } from '../src/prisma/prisma.service';

// Safety check: refuse to run unless the isolated test database is selected.
const databaseUrl = process.env.DATABASE_URL;

if (
  !databaseUrl ||
  new URL(databaseUrl).pathname !== '/mycitywatch_test'
) {
  throw new Error(
    'Refusing to run auth integration tests: DATABASE_URL must point to mycitywatch_test.',
  );
}

describe('AuthService PostgreSQL integration tests', () => {
  let app: INestApplication;
  let auth: AuthService;
  let prisma: PrismaService;

  const createdUserIds: string[] = [];

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();

    await app.init();

    auth = app.get(AuthService);
    prisma = app.get(PrismaService);
  });

  afterAll(async () => {
    if (createdUserIds.length > 0) {
      await prisma.user.deleteMany({
        where: {
          id: {
            in: createdUserIds,
          },
        },
      });
    }

    if (app) {
      await app.close();
    }
  });

  async function registerTestUser() {
    const uniqueId = randomUUID();
    const username = `test_${uniqueId.replace(/-/g, '').slice(0, 12)}`;
    const email = `test-${uniqueId}@example.com`;
    const password = 'IntegrationTestPass123!';

    const result = await auth.register({
      username,
      displayName: 'Integration Test User',
      email,
      password,
    });

    createdUserIds.push(result.user.id);

    return {
      userId: result.user.id,
      email,
      password,
      refreshToken: result.refreshToken,
    };
  }

  function hashToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }

  it('should register a user and store only a hashed refresh token', async () => {
    const registered = await registerTestUser();

    const storedToken = await prisma.refreshToken.findUnique({
      where: {
        tokenHash: hashToken(registered.refreshToken),
      },
    });

    expect(storedToken).not.toBeNull();
    expect(storedToken?.userId).toBe(registered.userId);
    expect(storedToken?.familyId).toBeDefined();
    expect(storedToken?.tokenHash).not.toBe(registered.refreshToken);
  });

  it('should log in with the correct password and reject an incorrect password', async () => {
    const registered = await registerTestUser();

    const loginResult = await auth.login({
      email: registered.email,
      password: registered.password,
    });

    expect(loginResult.accessToken).toBeDefined();
    expect(loginResult.refreshToken).toBeDefined();

    await expect(
      auth.login({
        email: registered.email,
        password: 'WrongPassword123!',
      }),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('should rotate a refresh token while preserving its session family', async () => {
    const registered = await registerTestUser();

    const oldTokenHash = hashToken(registered.refreshToken);

    const oldToken = await prisma.refreshToken.findUniqueOrThrow({
      where: {
        tokenHash: oldTokenHash,
      },
    });

    const result = await auth.refresh(registered.refreshToken);

    const newToken = await prisma.refreshToken.findUnique({
      where: {
        tokenHash: hashToken(result.refreshToken),
      },
    });

    const updatedOldToken = await prisma.refreshToken.findUniqueOrThrow({
      where: {
        id: oldToken.id,
      },
    });

    expect(result.refreshToken).not.toBe(registered.refreshToken);
    expect(newToken).not.toBeNull();
    expect(newToken?.familyId).toBe(oldToken.familyId);
    expect(updatedOldToken.revokedAt).not.toBeNull();
    expect(newToken?.revokedAt).toBeNull();
  });

  it('should revoke the entire session family when an old refresh token is reused', async () => {
    const registered = await registerTestUser();

    const oldTokenHash = hashToken(registered.refreshToken);

    const originalToken = await prisma.refreshToken.findUniqueOrThrow({
      where: {
        tokenHash: oldTokenHash,
      },
    });

    await auth.refresh(registered.refreshToken);

    await expect(
      auth.refresh(registered.refreshToken),
    ).rejects.toThrow(UnauthorizedException);

    const familyTokens = await prisma.refreshToken.findMany({
      where: {
        familyId: originalToken.familyId,
      },
    });

    expect(familyTokens.length).toBeGreaterThan(0);

    for (const token of familyTokens) {
      expect(token.revokedAt).not.toBeNull();
    }
  });

  it('should revoke every active token in a session family during logout', async () => {
    const registered = await registerTestUser();

    const originalToken = await prisma.refreshToken.findUniqueOrThrow({
      where: {
        tokenHash: hashToken(registered.refreshToken),
      },
    });

    await auth.logout(registered.refreshToken);

    const familyTokens = await prisma.refreshToken.findMany({
      where: {
        familyId: originalToken.familyId,
      },
    });

    expect(familyTokens.length).toBeGreaterThan(0);

    for (const token of familyTokens) {
      expect(token.revokedAt).not.toBeNull();
    }
  });

  it('should handle two simultaneous refresh attempts against the same token', async () => {
    const registered = await registerTestUser();

    const originalToken = await prisma.refreshToken.findUniqueOrThrow({
      where: {
        tokenHash: hashToken(registered.refreshToken),
      },
    });

    const results = await Promise.allSettled([
      auth.refresh(registered.refreshToken),
      auth.refresh(registered.refreshToken),
    ]);

    const successfulRequests = results.filter(
      (result) => result.status === 'fulfilled',
    );

    const rejectedRequests = results.filter(
      (result) => result.status === 'rejected',
    );

    expect(successfulRequests).toHaveLength(1);
    expect(rejectedRequests).toHaveLength(1);

    const familyTokens = await prisma.refreshToken.findMany({
      where: {
        familyId: originalToken.familyId,
      },
    });

    expect(familyTokens.length).toBeGreaterThan(0);

    for (const token of familyTokens) {
      expect(token.revokedAt).not.toBeNull();
    }
  });
});