import { IsUUID, IsOptional, IsEnum, IsInt, Min } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { TransactionStatus } from '../enums/transaction-status.enum';
import { TransactionType } from '../enums/transaction-type.enum';

export class FinancialSearchDto {
    @ApiPropertyOptional({ description: 'Filter by Customer ID' })
    @IsUUID()
    @IsOptional()
    customerId?: string;

    @ApiPropertyOptional({ description: 'Filter by Booking ID' })
    @IsUUID()
    @IsOptional()
    bookingId?: string;

    @ApiPropertyOptional({ enum: TransactionStatus, description: 'Filter by Transaction Status' })
    @IsEnum(TransactionStatus)
    @IsOptional()
    transactionStatus?: TransactionStatus;

    @ApiPropertyOptional({ enum: TransactionType, description: 'Filter by Transaction Type' })
    @IsEnum(TransactionType)
    @IsOptional()
    transactionType?: TransactionType;

    @ApiPropertyOptional({ description: 'Page number for pagination' })
    @Type(() => Number)
    @IsInt()
    @Min(1)
    @IsOptional()
    page?: number;

    @ApiPropertyOptional({ description: 'Items per page limit' })
    @Type(() => Number)
    @IsInt()
    @Min(1)
    @IsOptional()
    limit?: number;
}
