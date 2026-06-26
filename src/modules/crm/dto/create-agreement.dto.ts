import { IsUUID, IsNotEmpty, IsNumber, IsDateString, IsOptional, IsString, Min } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateAgreementDto {
    @ApiProperty({ description: 'Customer ID' })
    @IsUUID()
    @IsNotEmpty()
    customerId!: string;

    @ApiProperty({ description: 'Booking ID' })
    @IsUUID()
    @IsNotEmpty()
    bookingId!: string;

    @ApiProperty({ description: 'Agreement Date' })
    @IsDateString()
    @IsNotEmpty()
    agreementDate!: string;

    @ApiProperty({ description: 'Agreement Value' })
    @IsNumber()
    @Min(0)
    @IsNotEmpty()
    agreementValue!: number;

    @ApiPropertyOptional({ description: 'Remarks regarding the agreement' })
    @IsString()
    @IsOptional()
    remarks?: string;
}
