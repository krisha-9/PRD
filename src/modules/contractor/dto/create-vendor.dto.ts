import { IsString, IsNotEmpty, IsEmail, IsOptional, IsArray, IsObject, MinLength, MaxLength, Length } from 'class-validator';
import { Transform } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/**
 * DTO for Vendor onboarding registration.
 * Validates company details, PAN, GSTIN, email format, contact persons, and bank details before database insertion.
 * Used by VendorsController.
 */
export class CreateVendorDto {
    @ApiProperty({ description: 'Vendor company registered legal name', example: 'BuildCorp Structures Pvt Ltd' })
    @IsString()
    @MinLength(2)
    @MaxLength(255)
    @IsNotEmpty()
    companyName!: string;

    @ApiProperty({ description: 'Permanent Account Number (PAN) of the vendor', example: 'ABCDE1234F' })
    @IsString()
    @Length(10, 10)
    @IsNotEmpty()
    @Transform(({ value }) => typeof value === 'string' ? value.trim().toUpperCase() : value)
    pan!: string;

    @ApiProperty({ description: 'GSTIN Registration ID of the vendor', example: '27ABCDE1234F1Z5' })
    @IsString()
    @Length(15, 15)
    @IsNotEmpty()
    @Transform(({ value }) => typeof value === 'string' ? value.trim().toUpperCase() : value)
    gstin!: string;

    @ApiProperty({ description: 'Vendor primary contact email address', example: 'accounts@buildcorp.com' })
    @IsEmail()
    @IsNotEmpty()
    @Transform(({ value }) => typeof value === 'string' ? value.trim().toLowerCase() : value)
    email!: string;

    @ApiPropertyOptional({ description: 'Registered office physical address', example: 'Suite 401, Construction Plaza, Mumbai' })
    @IsString()
    @MaxLength(1000)
    @IsOptional()
    address?: string;

    @ApiProperty({
        description: 'Authorized contact representatives array',
        example: [
            {
                name: 'Rahul Shah',
                designation: 'Procurement Manager',
                mobile: '9876543210',
                email: 'rahul@buildcorp.com'
            }
        ]
    })
    @IsArray()
    @IsNotEmpty()
    contactPersons!: Record<string, any>[];

    @ApiProperty({
        description: 'Vendor banking account coordinates',
        example: {
            accountName: 'BuildCorp Structures Pvt Ltd',
            accountNumber: '1234567890',
            bankName: 'HDFC Bank',
            ifsc: 'HDFC0001234'
        }
    })
    @IsObject()
    @IsNotEmpty()
    bankDetails!: Record<string, any>;

    @ApiPropertyOptional({ description: 'Onboarding remarks or credentials verification comments', example: 'Background verified. Prior work on Residential phase 2.' })
    @IsString()
    @IsOptional()
    remarks?: string;

    @ApiPropertyOptional({ description: 'Dynamic tags, certifications, or custom classification metadata', example: { tier: 'Premium', supplyCapacity: 'High' } })
    @IsObject()
    @IsOptional()
    metadata?: Record<string, any>;
}
