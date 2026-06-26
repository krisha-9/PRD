import { IsUUID, IsEnum, IsOptional, IsString, IsInt, Min } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { AgreementStatus } from '../enums/agreement-status.enum';

export class AgreementSearchDto {
    @ApiPropertyOptional({ description: 'Filter by Customer ID' })
    @IsUUID()
    @IsOptional()
    customerId?: string;

    @ApiPropertyOptional({ description: 'Filter by Booking ID' })
    @IsUUID()
    @IsOptional()
    bookingId?: string;

    @ApiPropertyOptional({ enum: AgreementStatus, description: 'Filter by Agreement Status' })
    @IsEnum(AgreementStatus)
    @IsOptional()
    status?: AgreementStatus;

    @ApiPropertyOptional({ description: 'Filter by Agreement Number' })
    @IsString()
    @IsOptional()
    agreementNumber?: string;

    @ApiPropertyOptional({ description: 'Page number for pagination', default: 1 })
    @Type(() => Number)
    @IsInt()
    @Min(1)
    @IsOptional()
    page?: number = 1;

    @ApiPropertyOptional({ description: 'Items per page limit', default: 10 })
    @Type(() => Number)
    @IsInt()
    @Min(1)
    @IsOptional()
    limit?: number = 10;
}
