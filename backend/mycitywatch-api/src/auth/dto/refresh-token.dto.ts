
import { IsString, Matches } from 'class-validator';

export class RefreshTokenDto {
  @IsString()
  @Matches(/^[a-f0-9]{128}$/i, {
    message: 'Refresh token must be a valid 128-character hexadecimal token',
  })
  refreshToken: string;
}
