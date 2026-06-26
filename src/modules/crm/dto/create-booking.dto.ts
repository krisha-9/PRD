import { IsUUID, IsNotEmpty, IsNumber, IsOptional, IsString, MaxLength, Min } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateBookingDto {
    @ApiProperty({ description: 'Lead ID' })
    @IsUUID()
    @IsNotEmpty()
    leadId!: string;

    @ApiPropertyOptional({ description: 'Negotiation ID' })
    @IsUUID()
    @IsOptional()
    negotiationId?: string;

    @ApiPropertyOptional({ description: 'Project ID' })
    @IsUUID()
    @IsOptional()
    projectId?: string;

    @ApiPropertyOptional({ description: 'Unit ID' })
    @IsUUID()
    @IsOptional()
    unitId?: string;

    @ApiPropertyOptional({ description: 'Token reservation lock amount' })
    @IsNumber()
    @Min(0)
    @IsOptional()
    tokenAmount?: number;

    @ApiPropertyOptional({ description: 'Remarks regarding the booking', maxLength: 1000 })
    @IsString()
    @MaxLength(1000)
    @IsOptional()
    remarks?: string;
}
