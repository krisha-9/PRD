import { IsUUID, IsNotEmpty, IsNumber, Min, Max, IsString, MaxLength, IsDateString, IsOptional, IsObject, registerDecorator, ValidationOptions, ValidationArguments } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/**
 * Custom validator to check if a date is after another property's date value.
 */
export function IsAfter(property: string, validationOptions?: ValidationOptions) {
    return function (object: Object, propertyName: string) {
        registerDecorator({
            name: 'isAfter',
            target: object.constructor,
            propertyName: propertyName,
            constraints: [property],
            options: validationOptions,
            validator: {
                validate(value: any, args: ValidationArguments) {
                    const [relatedPropertyName] = args.constraints;
                    const relatedValue = (args.object as any)[relatedPropertyName];
                    if (!value || !relatedValue) return true;
                    return new Date(value) > new Date(relatedValue);
                },
                defaultMessage(args: ValidationArguments) {
                    const [relatedPropertyName] = args.constraints;
                    return `${args.property} must be after ${relatedPropertyName}`;
                }
            },
        });
    };
}

/**
 * DTO for creating contractor contracts.
 * Connects the legal contract details with specific vendors and projects.
 * Drives downstream procurement checks, payment eligibility blocks, and contract value tracking.
 */
export class CreateContractDto {
    @ApiProperty({ description: 'The unique ID of the Vendor (onboarded & active)', example: '9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d' })
    @IsUUID()
    @IsNotEmpty()
    vendorId!: string;

    @ApiProperty({ description: 'The unique ID of the Project from CRM/Construction', example: 'c3b9a8f2-8c1d-44a6-9812-9c3f0b2f567a' })
    @IsUUID()
    @IsNotEmpty()
    projectId!: string;

    @ApiProperty({ description: 'Total agreed financial value of the contract', example: 750000.00 })
    @Type(() => Number)
    @IsNumber()
    @Min(0.01)
    @IsNotEmpty()
    contractValue!: number;

    @ApiProperty({ description: 'Retention percentage held from vendor disbursements (0.00 to 100.00)', example: 5.00 })
    @Type(() => Number)
    @IsNumber()
    @Min(0)
    @Max(100)
    @IsNotEmpty()
    retentionPercentage!: number;

    @ApiProperty({ description: 'Payment milestone terms and definitions', example: '30% advance, 60% running bills, 10% on release of retention' })
    @IsString()
    @MaxLength(1000)
    @IsNotEmpty()
    paymentTerms!: string;

    @ApiProperty({ description: 'Contract start date', example: '2026-07-01T00:00:00.000Z' })
    @IsDateString()
    @IsNotEmpty()
    startDate!: string;

    @ApiProperty({ description: 'Contract end date (must be after start date)', example: '2027-06-30T00:00:00.000Z' })
    @IsDateString()
    @IsNotEmpty()
    @IsAfter('startDate', { message: 'endDate must be after startDate' })
    endDate!: string;

    @ApiPropertyOptional({ description: 'DocuSign/E-Sign envelope signature identity link', example: 'd5c2b3a8-4c12-4c9b-980b-22fae0c2f7b8' })
    @IsUUID()
    @IsOptional()
    digitalSignatureId?: string;

    @ApiPropertyOptional({ description: 'Internal remarks or scope highlights', example: 'Covers concrete and civil structures for Tower C.' })
    @IsString()
    @MaxLength(3000)
    @IsOptional()
    remarks?: string;

    @ApiPropertyOptional({ description: 'Custom classification tags or dynamic variables', example: { billingCycle: 'Monthly', qualitySLA: 'Tier1' } })
    @IsObject()
    @IsOptional()
    metadata?: Record<string, any>;
}
