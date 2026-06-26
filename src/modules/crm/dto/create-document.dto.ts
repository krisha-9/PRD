import { IsUUID, IsNotEmpty, IsEnum, IsString, IsNumber, IsOptional, IsDateString, Length, Min } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { DocumentType } from '../enums/document-type.enum';
import { StorageProvider } from '../enums/storage-provider.enum';

export class CreateDocumentDto {
    @ApiProperty({ description: 'Customer ID' })
    @IsUUID()
    @IsNotEmpty()
    customerId!: string;

    @ApiProperty({ description: 'Booking ID' })
    @IsUUID()
    @IsNotEmpty()
    bookingId!: string;

    @ApiProperty({ enum: DocumentType, description: 'Document Type' })
    @IsEnum(DocumentType)
    @IsNotEmpty()
    documentType!: DocumentType;

    @ApiProperty({ description: 'Document File Name' })
    @IsString()
    @IsNotEmpty()
    documentName!: string;

    @ApiPropertyOptional({ enum: StorageProvider, description: 'Storage Provider', default: StorageProvider.LOCAL })
    @IsEnum(StorageProvider)
    @IsOptional()
    storageProvider?: StorageProvider;

    @ApiProperty({ description: 'Storage Bucket Name' })
    @IsString()
    @IsNotEmpty()
    storageBucket!: string;

    @ApiProperty({ description: 'Storage Object Key' })
    @IsString()
    @IsNotEmpty()
    storageKey!: string;

    @ApiProperty({ description: 'SHA-256 Hex Hash Checksum' })
    @IsString()
    @Length(64, 64)
    @IsNotEmpty()
    checksumSHA256!: string;

    @ApiProperty({ description: 'Mime Type' })
    @IsString()
    @IsNotEmpty()
    mimeType!: string;

    @ApiProperty({ description: 'File Size in Bytes' })
    @IsNumber()
    @Min(0)
    @IsNotEmpty()
    fileSize!: number;

    @ApiPropertyOptional({ description: 'Document Expiry Date' })
    @IsDateString()
    @IsOptional()
    expiryDate?: string;

    @ApiPropertyOptional({ description: 'Additional Document Metadata' })
    @IsOptional()
    metadata?: Record<string, any>;
}
