import { IsUUID, IsNotEmpty, IsDateString, IsOptional, IsString, IsArray, ValidateNested, IsNumber, Min } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class ProcurementReceiptItemDto {
    @ApiProperty({ description: 'PO Line Item ID' })
    @IsUUID()
    @IsNotEmpty()
    orderItemId!: string;

    @ApiProperty({ description: 'Material ID' })
    @IsUUID()
    @IsNotEmpty()
    materialId!: string;

    @ApiProperty({ description: 'Received Quantity' })
    @IsNumber()
    @Min(0)
    @IsNotEmpty()
    receivedQuantity!: number;

    @ApiProperty({ description: 'Rejected Quantity' })
    @IsNumber()
    @Min(0)
    @IsNotEmpty()
    rejectedQuantity!: number;

    @ApiPropertyOptional({ description: 'Line Item Remarks' })
    @IsString()
    @IsOptional()
    remarks?: string;
}

export class RecordReceiptDto {
    @ApiProperty({ description: 'Received Date' })
    @IsDateString()
    @IsNotEmpty()
    receivedDate!: string;

    @ApiPropertyOptional({ description: 'Receipt Remarks' })
    @IsString()
    @IsOptional()
    remarks?: string;

    @ApiProperty({ description: 'Received Line Items', type: [ProcurementReceiptItemDto] })
    @IsArray()
    @ValidateNested({ each: true })
    @Type(() => ProcurementReceiptItemDto)
    @IsNotEmpty()
    items!: ProcurementReceiptItemDto[];
}
