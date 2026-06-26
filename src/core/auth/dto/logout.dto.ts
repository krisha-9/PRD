import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';

export class LogoutDto {
    @ApiProperty({ example: 'eyJhbGciOiJIUzI1NiIsIn...', description: 'JWT Refresh Token string' })
    @IsString()
    @IsNotEmpty()
    refreshToken!: string;
}
