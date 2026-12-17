import {
  IsEmail,
  IsOptional,
  IsString,
  Matches,
  MinLength,
  MaxLength,
  ValidateIf,
} from 'class-validator';

export class LoginDto {
  @ValidateIf((object) => !object.phoneNumber)
  @IsEmail()
  @IsOptional()
  email?: string;

  @ValidateIf((object) => !object.email)
  @IsString()
  @Matches(/^\+[1-9]\d{7,14}$/, {
    message: 'Phone number must use international format',
  })
  @IsOptional()
  phoneNumber?: string;

  @IsString()
  @MinLength(10)
  @MaxLength(72)
  password: string;
}