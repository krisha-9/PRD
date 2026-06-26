import { IsUUID, IsEnum, IsOptional, IsString, IsInt, Min } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { UnitStatus } from '../enums/unit-status.enum';

export class InventorySearchDto {
    @ApiPropertyOptional({ description: 'Filter by Project ID' })
    @IsUUID()
    @IsOptional()
    projectId?: string;

    @ApiPropertyOptional({ description: 'Filter by Tower ID' })
    @IsUUID()
    @IsOptional()
    towerId?: string;

    @ApiPropertyOptional({ description: 'Filter by Floor ID' })
    @IsUUID()
    @IsOptional()
    floorId?: string;

    @ApiPropertyOptional({ enum: UnitStatus, description: 'Filter by Unit Status' })
    @IsEnum(UnitStatus)
    @IsOptional()
    status?: UnitStatus;

    @ApiPropertyOptional({ description: 'Filter by Unit Number' })
    @IsString()
    @IsOptional()
    unitNumber?: string;

    @ApiPropertyOptional({ description: 'Page number for pagination', default: 1 })
    @Type(() => Number)
    @IsInt()
    @Min(1)
    @IsOptional()
    page?: number = 1;

    @ApiPropertyOptional({ description: 'Items per page limit', default: 10 })
    @Type(() => Number)
    @IsInt()
    @Min(1)
    @IsOptional()
    limit?: number = 10;
}
