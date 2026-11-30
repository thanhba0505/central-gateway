import { IsNotEmpty, IsString, IsBoolean, IsOptional, ValidateIf } from 'class-validator';
import { Transform } from 'class-transformer';
import { ApiProperty } from '@nestjs/swagger';

export class LoginDto {
  @ApiProperty({ example: 'admin', description: 'Username or account identifier' })
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @IsNotEmpty()
  username!: string;

  @ApiProperty({ example: 'SecurePassword123!', description: 'Account password' })
  @ValidateIf((o: LoginDto) => !o.devBypass)
  @IsString()
  @IsNotEmpty()
  password!: string;

  @ApiProperty({ example: true, required: false, description: 'Persist session long-term' })
  @IsBoolean()
  @IsOptional()
  rememberMe?: boolean;

  @ApiProperty({ example: false, required: false, description: 'Dev bypass for local development' })
  @IsBoolean()
  @IsOptional()
  devBypass?: boolean;
}
