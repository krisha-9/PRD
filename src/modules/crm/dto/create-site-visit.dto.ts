import { IsUUID, IsNotEmpty, IsString, IsOptional, MaxLength, IsDate } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateSiteVisitDto {
    @ApiProperty({ description: 'Lead ID' })
    @IsUUID()
    @IsNotEmpty()
    leadId!: string;

    @ApiProperty({ description: 'Assigned Agent User ID' })
    @IsUUID()
    @IsNotEmpty()
    assignedUserId!: string;

    @ApiProperty({ description: 'Visit Date and Time' })
    @Type(() => Date)
    @IsDate()
    @IsNotEmpty()
    visitDate!: Date;

    @ApiPropertyOptional({ description: 'Project ID for the site visit' })
    @IsUUID()
    @IsOptional()
    projectId?: string;

    @ApiPropertyOptional({ description: 'Remarks from the customer', maxLength: 1000 })
    @IsString()
    @MaxLength(1000)
    @IsOptional()
    customerRemarks?: string;
}
