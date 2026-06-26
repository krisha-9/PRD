import { IsUUID, IsNotEmpty, IsNumber, IsOptional, IsString, MaxLength, Min, Max } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateFinancialTransactionDto {
    @ApiProperty({ description: 'Booking ID' })
    @IsUUID()
    @IsNotEmpty()
    bookingId!: string;

    @ApiProperty({ description: 'Customer ID' })
    @IsUUID()
    @IsNotEmpty()
    customerId!: string;

    @ApiProperty({ description: 'Total property value' })
    @IsNumber()
    @Min(0)
    @IsNotEmpty()
    propertyValue!: number;

    @ApiProperty({ description: 'White amount component' })
    @IsNumber()
    @Min(0)
    @IsNotEmpty()
    whiteAmount!: number;

    @ApiPropertyOptional({ description: 'Cash amount component' })
    @IsNumber()
    @Min(0)
    @IsOptional()
    cashAmount?: number;

    @ApiProperty({ description: 'Cash conversion percentage (e.g. 1.00 for 1%)' })
    @IsNumber()
    @Min(0)
    @Max(100)
    @IsNotEmpty()
    cashConversionPercentage!: number;

    @ApiPropertyOptional({ description: 'Remarks', maxLength: 1000 })
    @IsString()
    @MaxLength(1000)
    @IsOptional()
    remarks?: string;

    @ApiPropertyOptional({ description: 'Optional Idempotency Key to prevent double execution' })
    @IsString()
    @IsOptional()
    idempotencyKey?: string;
}
