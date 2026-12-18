
import { validate } from 'class-validator';
import { RefreshTokenDto } from './refresh-token.dto';

describe('RefreshTokenDto', () => {
  it('should accept a valid 128-character hexadecimal token', async () => {
    const dto = new RefreshTokenDto();
    dto.refreshToken = 'a'.repeat(128);

    const errors = await validate(dto);

    expect(errors).toHaveLength(0);
  });

  it('should reject a missing refresh token', async () => {
    const dto = new RefreshTokenDto();

    const errors = await validate(dto);

    expect(errors.length).toBeGreaterThan(0);
  });

  it('should reject an empty refresh token', async () => {
    const dto = new RefreshTokenDto();
    dto.refreshToken = '';

    const errors = await validate(dto);

    expect(errors.length).toBeGreaterThan(0);
  });

  it('should reject a token that is too short', async () => {
    const dto = new RefreshTokenDto();
    dto.refreshToken = 'a'.repeat(64);

    const errors = await validate(dto);

    expect(errors.length).toBeGreaterThan(0);
  });

  it('should reject a token that is too long', async () => {
    const dto = new RefreshTokenDto();
    dto.refreshToken = 'a'.repeat(129);

    const errors = await validate(dto);

    expect(errors.length).toBeGreaterThan(0);
  });

  it('should reject invalid hexadecimal characters', async () => {
    const dto = new RefreshTokenDto();
    dto.refreshToken = 'z'.repeat(128);

    const errors = await validate(dto);

    expect(errors.length).toBeGreaterThan(0);
  });
});
