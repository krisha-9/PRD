import { IsUUID, IsEnum, IsOptional, IsInt, Min } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { FollowUpType } from '../enums/follow-up-type.enum';
import { FollowUpStatus } from '../enums/follow-up-status.enum';

export class FollowUpSearchDto {
    @ApiPropertyOptional({ description: 'Filter by Lead ID' })
    @IsUUID()
    @IsOptional()
    leadId?: string;

    @ApiPropertyOptional({ description: 'Filter by Assigned User ID' })
    @IsUUID()
    @IsOptional()
    assignedUserId?: string;

    @ApiPropertyOptional({ enum: FollowUpStatus, description: 'Filter by status' })
    @IsEnum(FollowUpStatus)
    @IsOptional()
    status?: FollowUpStatus;

    @ApiPropertyOptional({ enum: FollowUpType, description: 'Filter by follow-up type' })
    @IsEnum(FollowUpType)
    @IsOptional()
    followUpType?: FollowUpType;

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
