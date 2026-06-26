import { IsUUID, IsNotEmpty, IsNumber, IsOptional, IsString, IsArray, ValidateNested, Min, Max, IsDateString } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class ProgressPhotoDto {
    @ApiProperty({ description: 'Storage Provider' })
    @IsString()
    @IsNotEmpty()
    storageProvider!: string;

    @ApiProperty({ description: 'Storage Bucket' })
    @IsString()
    @IsNotEmpty()
    bucket!: string;

    @ApiProperty({ description: 'Storage Key' })
    @IsString()
    @IsNotEmpty()
    key!: string;

    @ApiPropertyOptional({ description: 'Checksum' })
    @IsString()
    @IsOptional()
    checksum?: string;

    @ApiPropertyOptional({ description: 'GPS Latitude' })
    @IsNumber()
    @IsOptional()
    latitude?: number;

    @ApiPropertyOptional({ description: 'GPS Longitude' })
    @IsNumber()
    @IsOptional()
    longitude?: number;

    @ApiProperty({ description: 'Capture Time' })
    @IsDateString()
    @IsNotEmpty()
    capturedAt!: string;
}

export class RecordProgressLogDto {
    @ApiProperty({ description: 'Completion Percentage (0-100)' })
    @IsNumber()
    @Min(0)
    @Max(100)
    @IsNotEmpty()
    completionPercentage!: number;

    @ApiPropertyOptional({ description: 'Engineer notes' })
    @IsString()
    @IsOptional()
    engineerNotes?: string;

    @ApiPropertyOptional({ description: 'Photos associated with this progress', type: [ProgressPhotoDto] })
    @IsArray()
    @ValidateNested({ each: true })
    @Type(() => ProgressPhotoDto)
    @IsOptional()
    photos?: ProgressPhotoDto[];
}
