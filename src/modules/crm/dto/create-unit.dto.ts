import { IsString, IsNotEmpty, IsUUID, IsNumber, IsOptional, IsEnum, IsBoolean, Min, MaxLength } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { UnitStatus } from '../enums/unit-status.enum';

export class CreateUnitDto {
    @ApiProperty({ description: 'Project ID' })
    @IsUUID()
    @IsNotEmpty()
    projectId!: string;

    @ApiProperty({ description: 'Tower ID' })
    @IsUUID()
    @IsNotEmpty()
    towerId!: string;

    @ApiProperty({ description: 'Floor ID' })
    @IsUUID()
    @IsNotEmpty()
    floorId!: string;

    @ApiProperty({ description: 'Unit Number' })
    @IsString()
    @IsNotEmpty()
    @MaxLength(50)
    unitNumber!: string;

    @ApiProperty({ description: 'Unit Type' })
    @IsString()
    @IsNotEmpty()
    @MaxLength(100)
    unitType!: string;

    @ApiProperty({ description: 'Carpet Area' })
    @IsNumber()
    @Min(0)
    carpetArea!: number;

    @ApiProperty({ description: 'Built-up Area' })
    @IsNumber()
    @Min(0)
    builtUpArea!: number;

    @ApiProperty({ description: 'Super Built-up Area' })
    @IsNumber()
    @Min(0)
    superBuiltUpArea!: number;

    @ApiProperty({ description: 'Base Price' })
    @IsNumber()
    @Min(0)
    basePrice!: number;

    @ApiPropertyOptional({ enum: UnitStatus, description: 'Unit status' })
    @IsEnum(UnitStatus)
    @IsOptional()
    status?: UnitStatus;

    @ApiPropertyOptional({ description: 'Is it a corner unit' })
    @IsBoolean()
    @IsOptional()
    isCornerUnit?: boolean;

    @ApiPropertyOptional({ description: 'Is it garden facing' })
    @IsBoolean()
    @IsOptional()
    isGardenFacing?: boolean;

    @ApiPropertyOptional({ description: 'Is it road facing' })
    @IsBoolean()
    @IsOptional()
    isRoadFacing?: boolean;

    @ApiPropertyOptional({ description: 'Additional orientation/pricing metadata' })
    @IsOptional()
    metadata?: Record<string, any>;
}
