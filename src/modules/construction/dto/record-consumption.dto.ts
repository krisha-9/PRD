import { IsUUID, IsNotEmpty, IsNumber, IsDateString, IsOptional, Min } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class RecordConsumptionDto {
    @ApiProperty({ description: 'Project ID' })
    @IsUUID()
    @IsNotEmpty()
    projectId!: string;

    @ApiProperty({ description: 'Milestone ID' })
    @IsUUID()
    @IsNotEmpty()
    milestoneId!: string;

    @ApiProperty({ description: 'Material ID' })
    @IsUUID()
    @IsNotEmpty()
    materialId!: string;

    @ApiProperty({ description: 'Quantity Consumed' })
    @IsNumber()
    @Min(0.0001)
    @IsNotEmpty()
    quantityConsumed!: number;

    @ApiProperty({ description: 'Consumption Date' })
    @IsDateString()
    @IsNotEmpty()
    consumedAt!: string;
}
