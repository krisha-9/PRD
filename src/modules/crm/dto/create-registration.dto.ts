import { IsUUID, IsNotEmpty, IsDateString, IsOptional, IsNumber, IsString, Min } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateRegistrationDto {
    @ApiProperty({ description: 'Booking ID' })
    @IsUUID()
    @IsNotEmpty()
    bookingId!: string;

    @ApiProperty({ description: 'Customer ID' })
    @IsUUID()
    @IsNotEmpty()
    customerId!: string;

    @ApiPropertyOptional({ description: 'Scheduled Date of Registration' })
    @IsDateString()
    @IsOptional()
    scheduledDate?: string;

    @ApiPropertyOptional({ description: 'Stamp Duty Amount Paid' })
    @IsNumber()
    @Min(0)
    @IsOptional()
    stampDuty?: number;

    @ApiPropertyOptional({ description: 'Registration Fees Paid' })
    @IsNumber()
    @Min(0)
    @IsOptional()
    registrationFees?: number;

    @ApiPropertyOptional({ description: 'Registrar Office' })
    @IsString()
    @IsOptional()
    registrarOffice?: string;

    @ApiPropertyOptional({ description: 'Remarks' })
    @IsString()
    @IsOptional()
    remarks?: string;
}
