
import { UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test, TestingModule } from '@nestjs/testing';
import { PrismaService } from '../../prisma/prisma.service';
import { JwtStrategy } from './jwt.strategy';

describe('JwtStrategy', () => {
  let strategy: JwtStrategy;

  const prismaMock = {
    user: {
      findUnique: jest.fn(),
    },
  };

  const configMock = {
    getOrThrow: jest.fn().mockReturnValue('test-access-secret'),
  };

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        JwtStrategy,
        { provide: ConfigService, useValue: configMock },
        { provide: PrismaService, useValue: prismaMock },
      ],
    }).compile();

    strategy = module.get<JwtStrategy>(JwtStrategy);
  });

  it('should authenticate an active user', async () => {
    prismaMock.user.findUnique.mockResolvedValue({
      id: 'user-123',
      username: 'testuser',
      status: 'ACTIVE',
    });

    await expect(
      strategy.validate({ sub: 'user-123' }),
    ).resolves.toEqual({
      userId: 'user-123',
      username: 'testuser',
    });
  });

  it('should reject a suspended user', async () => {
    prismaMock.user.findUnique.mockResolvedValue({
      id: 'user-123',
      username: 'testuser',
      status: 'SUSPENDED',
    });

    await expect(
      strategy.validate({ sub: 'user-123' }),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('should reject a deactivated user', async () => {
    prismaMock.user.findUnique.mockResolvedValue({
      id: 'user-123',
      username: 'testuser',
      status: 'DEACTIVATED',
    });

    await expect(
      strategy.validate({ sub: 'user-123' }),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('should reject a user who does not exist', async () => {
    prismaMock.user.findUnique.mockResolvedValue(null);

    await expect(
      strategy.validate({ sub: 'user-123' }),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('should reject a token without a user ID', async () => {
    await expect(
      strategy.validate({ sub: '' }),
    ).rejects.toThrow(UnauthorizedException);

    expect(prismaMock.user.findUnique).not.toHaveBeenCalled();
  });
});
