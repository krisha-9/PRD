import { IsUUID, IsNotEmpty, IsString, IsNumber, Min, MaxLength, IsDateString, IsOptional, IsObject, IsArray, ValidateNested, registerDecorator, ValidationOptions, ValidationArguments } from 'class-validator';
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
 * Nested DTO representing individual work order line items (BOQ Items).
 */
export class CreateWorkOrderItemDto {
    @ApiProperty({ description: 'Bill of Quantities (BOQ) code or label reference', example: 'BOQ-CIVIL-001' })
    @IsString()
    @MaxLength(500)
    @IsNotEmpty()
    boqItem!: string;

    @ApiProperty({ description: 'Quantity required for the work order item', example: 150.50 })
    @Type(() => Number)
    @IsNumber()
    @Min(0.0001)
    @IsNotEmpty()
    quantity!: number;

    @ApiProperty({ description: 'Rate per unit of quantity', example: 1200.00 })
    @Type(() => Number)
    @IsNumber()
    @Min(0.0001)
    @IsNotEmpty()
    unitRate!: number;
}

/**
 * DTO for creating contractor work orders.
 * Bridges projects, milestones, vendors, and parent contracts with specific scopes of work.
 * Line items are validated and their total values are checked against contract capacity server-side.
 */
export class CreateWorkOrderDto {
    @ApiProperty({ description: 'The unique ID of the Project from CRM/Construction', example: 'c3b9a8f2-8c1d-44a6-9812-9c3f0b2f567a' })
    @IsUUID()
    @IsNotEmpty()
    projectId!: string;

    @ApiProperty({ description: 'The unique ID of the Vendor (onboarded & active)', example: '9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d' })
    @IsUUID()
    @IsNotEmpty()
    vendorId!: string;

    @ApiProperty({ description: 'Parent contractor contract ID', example: 'e3c2b1a8-8c1d-4c9b-980b-22fae0c2f7b8' })
    @IsUUID()
    @IsNotEmpty()
    contractId!: string;

    @ApiProperty({ description: 'Construction project milestone ID', example: 'f3a9b8c2-4c1d-44a6-9812-9c3f0b2f567a' })
    @IsUUID()
    @IsNotEmpty()
    milestoneId!: string;

    @ApiProperty({ description: 'Technical scope of work descriptor', example: 'Supply and installation of reinforcement bars for foundation level 2.' })
    @IsString()
    @MaxLength(5000)
    @IsNotEmpty()
    scope!: string;

    @ApiProperty({ description: 'Estimated financial cost of this work order (total BOQ sum)', example: 180600.00 })
    @Type(() => Number)
    @IsNumber()
    @Min(0.01)
    @IsNotEmpty()
    estimatedCost!: number;

    @ApiProperty({ description: 'Work execution start date', example: '2026-07-15T00:00:00.000Z' })
    @IsDateString()
    @IsNotEmpty()
    startDate!: string;

    @ApiProperty({ description: 'Work execution end date (must be after start date)', example: '2026-09-15T00:00:00.000Z' })
    @IsDateString()
    @IsNotEmpty()
    @IsAfter('startDate', { message: 'endDate must be after startDate' })
    endDate!: string;

    @ApiPropertyOptional({ description: 'Additional remarks or execution warnings', example: 'Requires safety gear level 3. Subject to weather checks.' })
    @IsString()
    @MaxLength(3000)
    @IsOptional()
    remarks?: string;

    @ApiPropertyOptional({ description: 'Custom metadata parameters', example: { department: 'CivilWorks', supervisorId: 'u4c2b3a8-4c12-4c9b-980b-22fae0c2f7b8' } })
    @IsObject()
    @IsOptional()
    metadata?: Record<string, any>;

    @ApiProperty({ description: 'Line items matching BOQ list', type: [CreateWorkOrderItemDto] })
    @IsArray()
    @ValidateNested({ each: true })
    @Type(() => CreateWorkOrderItemDto)
    @IsNotEmpty()
    items!: CreateWorkOrderItemDto[];
}
