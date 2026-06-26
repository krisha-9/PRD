import { IsString, IsNotEmpty, IsOptional, IsEnum, IsDateString, MaxLength } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ProjectStatus } from '../enums/project-status.enum';

export class CreateProjectDto {
    @ApiProperty({ description: 'Unique Project Code' })
    @IsString()
    @IsNotEmpty()
    @MaxLength(100)
    projectCode!: string;

    @ApiProperty({ description: 'Project Name' })
    @IsString()
    @IsNotEmpty()
    @MaxLength(255)
    name!: string;

    @ApiPropertyOptional({ description: 'Description of the project' })
    @IsString()
    @IsOptional()
    description?: string;

    @ApiPropertyOptional({ enum: ProjectStatus, description: 'Project status' })
    @IsEnum(ProjectStatus)
    @IsOptional()
    status?: ProjectStatus;

    @ApiPropertyOptional({ description: 'Location of the project' })
    @IsString()
    @IsOptional()
    @MaxLength(255)
    location?: string;

    @ApiPropertyOptional({ description: 'Launch date of the project' })
    @IsDateString()
    @IsOptional()
    launchDate?: string;

    @ApiPropertyOptional({ description: 'Estimated or actual completion date' })
    @IsDateString()
    @IsOptional()
    completionDate?: string;
}
