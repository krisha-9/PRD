import { IsUUID, IsEnum, IsOptional, IsInt, Min } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { DocumentType } from '../enums/document-type.enum';
import { DocumentStatus } from '../enums/document-status.enum';

export class DocumentSearchDto {
    @ApiPropertyOptional({ description: 'Filter by Customer ID' })
    @IsUUID()
    @IsOptional()
    customerId?: string;

    @ApiPropertyOptional({ description: 'Filter by Booking ID' })
    @IsUUID()
    @IsOptional()
    bookingId?: string;

    @ApiPropertyOptional({ enum: DocumentType, description: 'Filter by Document Type' })
    @IsEnum(DocumentType)
    @IsOptional()
    documentType?: DocumentType;

    @ApiPropertyOptional({ enum: DocumentStatus, description: 'Filter by Verification Status' })
    @IsEnum(DocumentStatus)
    @IsOptional()
    status?: DocumentStatus;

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
