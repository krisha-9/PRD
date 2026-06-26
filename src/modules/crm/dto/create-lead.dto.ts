import { IsString, IsNotEmpty, IsOptional, IsEmail, IsEnum, IsNumber, IsUUID } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { LeadSource } from '../enums/lead-source.enum';
import { LeadStatus } from '../enums/lead-status.enum';

export class CreateLeadDto {
    @ApiProperty({ description: 'Lead first name' })
    @IsString()
    @IsNotEmpty()
    firstName!: string;

    @ApiPropertyOptional({ description: 'Lead last name' })
    @IsString()
    @IsOptional()
    lastName?: string;

    @ApiProperty({ description: 'Lead email address' })
    @IsEmail()
    @IsNotEmpty()
    email!: string;

    @ApiProperty({ description: 'Lead phone number' })
    @IsString()
    @IsNotEmpty()
    phone!: string;

    @ApiProperty({ enum: LeadSource, description: 'Lead referral or acquisition source' })
    @IsEnum(LeadSource)
    @IsNotEmpty()
    source!: LeadSource;

    @ApiPropertyOptional({ enum: LeadStatus, description: 'Initial status of the lead', default: LeadStatus.NEW })
    @IsEnum(LeadStatus)
    @IsOptional()
    status?: LeadStatus;

    @ApiPropertyOptional({ description: 'Associated agent userId' })
    @IsUUID()
    @IsOptional()
    assignedToUserId?: string;

    @ApiPropertyOptional({ description: 'Lead Owner userId' })
    @IsUUID()
    @IsOptional()
    leadOwnerId?: string;

    @ApiPropertyOptional({ description: 'Property or project name interested in' })
    @IsString()
    @IsOptional()
    projectInterested?: string;

    @ApiPropertyOptional({ description: 'Allocated budget for purchase' })
    @IsNumber()
    @IsOptional()
    budget?: number;

    @ApiPropertyOptional({ description: 'Operational remarks/comments' })
    @IsString()
    @IsOptional()
    remarks?: string;

    @ApiPropertyOptional({ description: 'Lead campaign and tracker metadata' })
    @IsOptional()
    metadata?: Record<string, any>;
}
