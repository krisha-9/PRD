import { IsUUID, IsNotEmpty, IsString, IsOptional, IsNumber, IsDateString, IsEnum, Min, Max } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { DependencyType } from '../enums/dependency-type.enum';

export class CreateMilestoneDto {
    @ApiProperty({ description: 'Project ID' })
    @IsUUID()
    @IsNotEmpty()
    projectId!: string;

    @ApiPropertyOptional({ description: 'Parent Milestone ID' })
    @IsUUID()
    @IsOptional()
    parentMilestoneId?: string;

    @ApiPropertyOptional({ description: 'Predecessor Milestone ID' })
    @IsUUID()
    @IsOptional()
    predecessorMilestoneId?: string;

    @ApiPropertyOptional({ description: 'Dependency Type', enum: DependencyType })
    @IsEnum(DependencyType)
    @IsOptional()
    dependencyType?: DependencyType;

    @ApiProperty({ description: 'Milestone Name' })
    @IsString()
    @IsNotEmpty()
    milestoneName!: string;

    @ApiPropertyOptional({ description: 'Milestone Description' })
    @IsString()
    @IsOptional()
    description?: string;

    @ApiPropertyOptional({ description: 'Sort Order' })
    @IsNumber()
    @IsOptional()
    sortOrder?: number;

    @ApiPropertyOptional({ description: 'Level' })
    @IsNumber()
    @IsOptional()
    level?: number;

    @ApiProperty({ description: 'Start Date' })
    @IsDateString()
    @IsNotEmpty()
    startDate!: string;

    @ApiProperty({ description: 'End Date' })
    @IsDateString()
    @IsNotEmpty()
    endDate!: string;

    @ApiPropertyOptional({ description: 'Progress Weight (1-100)' })
    @IsNumber()
    @Min(0)
    @Max(100)
    @IsOptional()
    progressWeight?: number;

    @ApiPropertyOptional({ description: 'Cost Estimation' })
    @IsNumber()
    @Min(0)
    @IsOptional()
    costEstimation?: number;
}
