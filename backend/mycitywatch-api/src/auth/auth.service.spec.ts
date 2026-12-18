import { UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Test, TestingModule } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service';
import { AuthService } from './auth.service';

describe('AuthService session management', () => {
  let service: AuthService;

  const prismaMock = {
    refreshToken: {
      create: jest.fn(),
      findUnique: jest.fn(),
      updateMany: jest.fn(),
    },
    $transaction: jest.fn(),
  };

  const jwtMock = {
    signAsync: jest.fn().mockResolvedValue('test-access-token'),
  };

  const configMock = {
    getOrThrow: jest.fn().mockReturnValue('test-access-secret'),
  };

  beforeEach(async () => {
    jest.clearAllMocks();

    prismaMock.refreshToken.create.mockResolvedValue({});
    prismaMock.refreshToken.updateMany.mockResolvedValue({ count: 1 });

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: PrismaService, useValue: prismaMock },
        { provide: JwtService, useValue: jwtMock },
        { provide: ConfigService, useValue: configMock },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
  });

  it('should create a new session family when creating tokens', async () => {
    const user = {
      id: 'user-123',
      username: 'testuser',
      displayName: 'Test User',
      email: 'test@example.com',
      phoneNumber: null,
      avatarUrl: null,
    };

    const result = await (service as any).createTokens(user);

    expect(result.accessToken).toBe('test-access-token');
    expect(result.refreshToken).toBeDefined();

    const savedToken = prismaMock.refreshToken.create.mock.calls[0][0];

    expect(savedToken.data.familyId).toEqual(expect.any(String));
    expect(savedToken.data.userId).toBe('user-123');
  });

  it('should reject an unknown refresh token', async () => {
    prismaMock.refreshToken.findUnique.mockResolvedValue(null);

    await expect(service.refresh('unknown-token')).rejects.toThrow(
      UnauthorizedException,
    );
  });

  it('should revoke the session family when a revoked token is reused', async () => {
    prismaMock.refreshToken.findUnique.mockResolvedValue({
      id: 'token-123',
      familyId: 'family-123',
      revokedAt: new Date(),
      expiresAt: new Date(Date.now() + 60_000),
      user: {
        id: 'user-123',
        username: 'testuser',
        displayName: 'Test User',
        email: 'test@example.com',
        phoneNumber: null,
        avatarUrl: null,
        status: 'ACTIVE',
      },
    });

    await expect(service.refresh('reused-token')).rejects.toThrow(
      UnauthorizedException,
    );

    expect(prismaMock.refreshToken.updateMany).toHaveBeenCalledWith({
      where: {
        familyId: 'family-123',
        revokedAt: null,
      },
      data: {
        revokedAt: expect.any(Date),
      },
    });
  });

  it('should revoke the entire session family during logout', async () => {
    prismaMock.refreshToken.findUnique.mockResolvedValue({
      familyId: 'family-123',
    });

    await expect(service.logout('logout-token')).resolves.toEqual({
      message: 'Logged out successfully',
    });

    expect(prismaMock.refreshToken.updateMany).toHaveBeenCalledWith({
      where: {
        familyId: 'family-123',
        revokedAt: null,
      },
      data: {
        revokedAt: expect.any(Date),
      },
    });
  });
  it('should preserve the session family when refreshing a token', async () => {
    prismaMock.refreshToken.findUnique.mockResolvedValue({
      id: 'token-123',
      familyId: 'family-123',
      revokedAt: null,
      expiresAt: new Date(Date.now() + 60_000),
      user: {
        id: 'user-123',
        username: 'testuser',
        displayName: 'Test User',
        email: 'test@example.com',
        phoneNumber: null,
        avatarUrl: null,
        status: 'ACTIVE',
      },
    });

    const txMock = {
      refreshToken: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        create: jest.fn().mockResolvedValue({}),
      },
    };

    prismaMock.$transaction.mockImplementation(
      async (callback: (tx: typeof txMock) => Promise<unknown>) =>
        callback(txMock),
    );

    const result = await service.refresh('valid-refresh-token');

    expect(result.accessToken).toBe('test-access-token');
    expect(result.refreshToken).toBeDefined();

    expect(txMock.refreshToken.create).toHaveBeenCalledWith({
      data: {
        tokenHash: expect.any(String),
        userId: 'user-123',
        familyId: 'family-123',
        expiresAt: expect.any(Date),
      },
    });
  });

  it('should revoke the session family when token rotation fails', async () => {
    prismaMock.refreshToken.findUnique.mockResolvedValue({
      id: 'token-123',
      familyId: 'family-123',
      revokedAt: null,
      expiresAt: new Date(Date.now() + 60_000),
      user: {
        id: 'user-123',
        username: 'testuser',
        displayName: 'Test User',
        email: 'test@example.com',
        phoneNumber: null,
        avatarUrl: null,
        status: 'ACTIVE',
      },
    });

    const txMock = {
      refreshToken: {
        updateMany: jest.fn().mockResolvedValue({ count: 0 }),
        create: jest.fn(),
      },
    };

    prismaMock.$transaction.mockImplementation(
      async (callback: (tx: typeof txMock) => Promise<unknown>) =>
        callback(txMock),
    );

    await expect(
      service.refresh('already-used-refresh-token'),
    ).rejects.toThrow(UnauthorizedException);

    expect(txMock.refreshToken.create).not.toHaveBeenCalled();

    expect(prismaMock.refreshToken.updateMany).toHaveBeenCalledWith({
      where: {
        familyId: 'family-123',
        revokedAt: null,
      },
      data: {
        revokedAt: expect.any(Date),
      },
    });
  });
 
  });
