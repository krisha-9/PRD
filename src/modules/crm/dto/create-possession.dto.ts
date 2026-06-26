import { IsUUID, IsNotEmpty, IsDateString, IsOptional, IsString } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreatePossessionDto {
    @ApiProperty({ description: 'Booking ID' })
    @IsUUID()
    @IsNotEmpty()
    bookingId!: string;

    @ApiProperty({ description: 'Customer ID' })
    @IsUUID()
    @IsNotEmpty()
    customerId!: string;

    @ApiPropertyOptional({ description: 'Scheduled Date of Possession' })
    @IsDateString()
    @IsOptional()
    scheduledDate?: string;

    @ApiPropertyOptional({ description: 'Remarks' })
    @IsString()
    @IsOptional()
    remarks?: string;
}
