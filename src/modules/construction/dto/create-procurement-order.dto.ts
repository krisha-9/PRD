import { IsUUID, IsNotEmpty, IsString, IsOptional, IsArray, ValidateNested, IsNumber, Min } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class ProcurementOrderItemDto {
    @ApiProperty({ description: 'Material ID' })
    @IsUUID()
    @IsNotEmpty()
    materialId!: string;

    @ApiProperty({ description: 'Ordered Quantity' })
    @IsNumber()
    @Min(0.0001)
    @IsNotEmpty()
    quantity!: number;

    @ApiProperty({ description: 'Unit Price' })
    @IsNumber()
    @Min(0)
    @IsNotEmpty()
    unitPrice!: number;
}

export class CreateProcurementOrderDto {
    @ApiProperty({ description: 'Project ID' })
    @IsUUID()
    @IsNotEmpty()
    projectId!: string;

    @ApiProperty({ description: 'Vendor ID' })
    @IsUUID()
    @IsNotEmpty()
    vendorId!: string;

    @ApiProperty({ description: 'Vendor Name' })
    @IsString()
    @IsNotEmpty()
    vendorName!: string;

    @ApiPropertyOptional({ description: 'Vendor GST Number' })
    @IsString()
    @IsOptional()
    vendorGST?: string;

    @ApiPropertyOptional({ description: 'Vendor Address' })
    @IsString()
    @IsOptional()
    vendorAddress?: string;

    @ApiPropertyOptional({ description: 'Vendor Contact Info' })
    @IsString()
    @IsOptional()
    vendorContact?: string;

    @ApiPropertyOptional({ description: 'Remarks' })
    @IsString()
    @IsOptional()
    remarks?: string;

    @ApiProperty({ description: 'Line Items', type: [ProcurementOrderItemDto] })
    @IsArray()
    @ValidateNested({ each: true })
    @Type(() => ProcurementOrderItemDto)
    @IsNotEmpty()
    items!: ProcurementOrderItemDto[];
}
