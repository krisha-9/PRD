import { IsUUID, IsNotEmpty, IsNumber, Min, Max, IsEnum, IsString, MaxLength, IsArray, ValidateNested, IsOptional, Length, IsDateString } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { InspectionStatus } from '../../finance/enums/inspection-status.enum';

/**
 * Nested DTO representing quality inspection evidence photo attachments.
 * Captures storage pointers, SHA256 hashes, and capture coordinates.
 */
export class CreateInspectionPhotoDto {
    @ApiProperty({ description: 'Object storage provider name', example: 'S3' })
    @IsString()
    @IsNotEmpty()
    storageProvider!: string;

    @ApiProperty({ description: 'Storage bucket container name', example: 'realestate-quality-inspections' })
    @IsString()
    @MaxLength(255)
    @IsNotEmpty()
    bucket!: string;

    @ApiProperty({ description: 'Storage key path to the photo file', example: 'evidence/inspection-123/site-view-1.jpg' })
    @IsString()
    @MaxLength(1000)
    @IsNotEmpty()
    key!: string;

    @ApiProperty({ description: 'SHA-256 integrity checksum hash of the image file', example: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855' })
    @IsString()
    @Length(64, 64)
    @IsNotEmpty()
    checksum!: string;

    @ApiPropertyOptional({ description: 'Latitude coordinate of the photo capture location', example: 19.0760 })
    @Type(() => Number)
    @IsNumber()
    @Min(-90)
    @Max(90)
    @IsOptional()
    latitude?: number;

    @ApiPropertyOptional({ description: 'Longitude coordinate of the photo capture location', example: 72.8777 })
    @Type(() => Number)
    @IsNumber()
    @Min(-180)
    @Max(180)
    @IsOptional()
    longitude?: number;

    @ApiProperty({ description: 'Timestamp when the photo was originally captured', example: '2026-07-20T10:30:00.000Z' })
    @IsDateString()
    @IsNotEmpty()
    capturedAt!: string;
}

/**
 * DTO for recording site quality inspections.
 * Connects inspections to specific work orders, collects performance scoring, remarks,
 * and handles geo-tagged evidence photo uploads.
 */
export class CreateInspectionDto {
    @ApiProperty({ description: 'The unique ID of the Work Order inspected', example: 'a4b2c3d8-4c12-4c9b-980b-22fae0c2f7b8' })
    @IsUUID('4')
    @IsNotEmpty()
    workOrderId!: string;

    @ApiProperty({ description: 'Quality inspection score (0.00 to 100.00)', example: 85.50 })
    @Type(() => Number)
    @IsNumber()
    @Min(0)
    @Max(100)
    @IsNotEmpty()
    score!: number;

    @ApiProperty({ enum: InspectionStatus, description: 'Outcome status of the inspection', example: InspectionStatus.PASSED })
    @IsEnum(InspectionStatus)
    @IsNotEmpty()
    status!: InspectionStatus;

    @ApiPropertyOptional({ description: 'Inspector notes or defect list description', example: 'Structure meets reinforcement load specifications. 2 hairline surface cracks marked for minor rework.' })
    @IsString()
    @MaxLength(3000)
    @IsOptional()
    remarks?: string;

    @ApiPropertyOptional({ description: 'Geo-tagged evidence photos array', type: [CreateInspectionPhotoDto] })
    @IsArray()
    @ValidateNested({ each: true })
    @Type(() => CreateInspectionPhotoDto)
    @IsOptional()
    photos?: CreateInspectionPhotoDto[];
}
