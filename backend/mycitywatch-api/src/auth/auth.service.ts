import {
  Injectable,
  ConflictException,
  UnauthorizedException,
  BadRequestException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../prisma/prisma.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import * as bcrypt from 'bcrypt';
import { createHash, randomBytes, randomUUID } from 'crypto';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  private hashRefreshToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }

  private async createTokens(user: {
    id: string;
    username: string;
    displayName: string;
    email: string | null;
    phoneNumber: string | null;
    avatarUrl: string | null;
  }) {
    const accessToken = await this.jwtService.signAsync(
      { sub: user.id, username: user.username },
      {
        secret: this.configService.getOrThrow<string>('JWT_ACCESS_SECRET'),
        expiresIn: '15m',
      },
    );

    const refreshToken = randomBytes(64).toString('hex');
    const familyId = randomUUID();
    const tokenHash = this.hashRefreshToken(refreshToken);

    await this.prisma.refreshToken.create({
      data: {
        tokenHash,
        userId: user.id,
        familyId,
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      },
    });

    return {
      accessToken,
      refreshToken,
      user,
    };
  }

  async register(dto: RegisterDto) {
    if (!dto.email && !dto.phoneNumber) {
      throw new BadRequestException(
        'An email address or phone number is required',
      );
    }

    if (Buffer.byteLength(dto.password, 'utf8') > 72) {
      throw new BadRequestException('Password must not exceed 72 bytes');
    }

    const username = dto.username.trim().toLowerCase();
    const email = dto.email?.trim().toLowerCase();
    const phoneNumber = dto.phoneNumber?.trim();

    const passwordHash = await bcrypt.hash(dto.password, 12);

    try {
      const user = await this.prisma.user.create({
        data: {
          username,
          displayName: dto.displayName.trim(),
          email,
          phoneNumber,
          passwordHash,
        },
        select: {
          id: true,
          username: true,
          displayName: true,
          email: true,
          phoneNumber: true,
          avatarUrl: true,
        },
      });

      return await this.createTokens(user);
    } catch (error) {
      if (
        typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        error.code === 'P2002'
      ) {
        throw new ConflictException(
          'Username, email or phone number is already registered',
        );
      }

      throw error;
    }
  }

  async login(dto: LoginDto) {
    const email = dto.email?.trim().toLowerCase();
    const phoneNumber = dto.phoneNumber?.trim();

    if (!email && !phoneNumber) {
      throw new BadRequestException(
        'An email address or phone number is required',
      );
    }

    const user = await this.prisma.user.findFirst({
      where: {
        OR: [
          ...(email ? [{ email }] : []),
          ...(phoneNumber ? [{ phoneNumber }] : []),
        ],
      },
    });

    if (!user || !(await bcrypt.compare(dto.password, user.passwordHash))) {
      throw new UnauthorizedException('Invalid login credentials');
    }

    if (user.status !== 'ACTIVE') {
      throw new UnauthorizedException('This account is not active');
    }

    return this.createTokens({
      id: user.id,
      username: user.username,
      displayName: user.displayName,
      email: user.email,
      phoneNumber: user.phoneNumber,
      avatarUrl: user.avatarUrl,
    });
  }

  async refresh(rawToken: string) {
    if (!rawToken || typeof rawToken !== 'string') {
      throw new UnauthorizedException('Invalid refresh token');
    }

    const tokenHash = this.hashRefreshToken(rawToken);
    const now = new Date();

    const storedToken = await this.prisma.refreshToken.findUnique({
      where: { tokenHash },
      include: {
        user: {
          select: {
            id: true,
            username: true,
            displayName: true,
            email: true,
            phoneNumber: true,
            avatarUrl: true,
            status: true,
          },
        },
      },
    });

    if (!storedToken) {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }

    if (storedToken.revokedAt) {
      await this.prisma.refreshToken.updateMany({
        where: {
          familyId: storedToken.familyId,
          revokedAt: null,
        },
        data: {
          revokedAt: now,
        },
      });

      throw new UnauthorizedException(
        'Refresh token reuse detected; session revoked',
      );
    }

    if (storedToken.expiresAt <= now || storedToken.user.status !== 'ACTIVE') {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }

    const user = {
      id: storedToken.user.id,
      username: storedToken.user.username,
      displayName: storedToken.user.displayName,
      email: storedToken.user.email,
      phoneNumber: storedToken.user.phoneNumber,
      avatarUrl: storedToken.user.avatarUrl,
    };

    const accessToken = await this.jwtService.signAsync(
      { sub: user.id, username: user.username },
      {
        secret: this.configService.getOrThrow<string>('JWT_ACCESS_SECRET'),
        expiresIn: '15m',
      },
    );

    const newRefreshToken = randomBytes(64).toString('hex');
    const newTokenHash = this.hashRefreshToken(newRefreshToken);

    const rotationSucceeded = await this.prisma.$transaction(async (tx) => {
      const revoked = await tx.refreshToken.updateMany({
        where: {
          id: storedToken.id,
          revokedAt: null,
          expiresAt: { gt: now },
        },
        data: { revokedAt: now },
      });

      if (revoked.count !== 1) {
        return false;
      }

      await tx.refreshToken.create({
        data: {
          tokenHash: newTokenHash,
          userId: user.id,
          familyId: storedToken.familyId,
          expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        },
      });

      return true;
    });

    if (!rotationSucceeded) {
      await this.prisma.refreshToken.updateMany({
        where: {
          familyId: storedToken.familyId,
          revokedAt: null,
        },
        data: {
          revokedAt: now,
        },
      });

      throw new UnauthorizedException(
        'Refresh token reuse detected; session revoked',
      );
    }

    return {
      accessToken,
      refreshToken: newRefreshToken,
      user,
    };
  }
  async logout(rawToken: string) {
    if (!rawToken || typeof rawToken !== 'string') {
      throw new UnauthorizedException('Invalid refresh token');
    }

    const tokenHash = this.hashRefreshToken(rawToken);

    const storedToken = await this.prisma.refreshToken.findUnique({
      where: { tokenHash },
      select: {
        familyId: true,
      },
    });

    if (storedToken) {
      await this.prisma.refreshToken.updateMany({
        where: {
          familyId: storedToken.familyId,
          revokedAt: null,
        },
        data: {
          revokedAt: new Date(),
        },
      });
    }

    return {
      message: 'Logged out successfully',
    };
  }
  async logoutAll(userId: string) {
    await this.prisma.refreshToken.updateMany({
      where: {
        userId,
        revokedAt: null,
      },
      data: {
        revokedAt: new Date(),
      },
    });

    return {
      message: 'Logged out from all devices successfully',
    };
  }
  async getMe(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        username: true,
        displayName: true,
        email: true,
        phoneNumber: true,
        bio: true,
        avatarUrl: true,
        status: true,
        createdAt: true,
      },
    });

    if (!user || user.status !== 'ACTIVE') {
      throw new UnauthorizedException('User account is unavailable');
    }

    return user;
  }
}
