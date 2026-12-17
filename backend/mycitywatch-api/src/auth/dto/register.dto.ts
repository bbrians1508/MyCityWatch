import {
  IsEmail,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
  ValidateIf,
} from 'class-validator';

export class RegisterDto {
  @IsString()
  @MinLength(3)
  @MaxLength(30)
  @Matches(/^[a-zA-Z0-9_]+$/, {
    message: 'Username can only contain letters, numbers, and underscores',
  })
  username: string;

  @IsString()
  @MinLength(2)
  @MaxLength(60)
  displayName: string;

  @ValidateIf((object) => !object.phoneNumber)
  @IsEmail()
  @IsOptional()
  email?: string;

  @ValidateIf((object) => !object.email)
  @IsString()
  @Matches(/^\+[1-9]\d{7,14}$/, {
    message: 'Phone number must use international format, e.g. +2348012345678',
  })
  @IsOptional()
  phoneNumber?: string;

  @IsString()
  @MinLength(10)
  @MaxLength(72)
  password: string;
}