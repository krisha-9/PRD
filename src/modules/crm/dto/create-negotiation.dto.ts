import { IsUUID, IsNotEmpty, IsNumber, IsOptional, IsString, MaxLength, Min } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateNegotiationDto {
    @ApiProperty({ description: 'Lead ID' })
    @IsUUID()
    @IsNotEmpty()
    leadId!: string;

    @ApiProperty({ description: 'Assigned User ID' })
    @IsUUID()
    @IsNotEmpty()
    assignedUserId!: string;

    @ApiPropertyOptional({ description: 'Expected deal value' })
    @IsNumber()
    @Min(0)
    @IsOptional()
    expectedValue?: number;

    @ApiPropertyOptional({ description: 'Customer allocated budget' })
    @IsNumber()
    @Min(0)
    @IsOptional()
    customerBudget?: number;

    @ApiPropertyOptional({ description: 'Notes regarding negotiation', maxLength: 2000 })
    @IsString()
    @MaxLength(2000)
    @IsOptional()
    notes?: string;
}
