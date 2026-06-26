import { IsUUID, IsEnum, IsNotEmpty, IsString, IsOptional, MaxLength, IsDate } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { FollowUpType } from '../enums/follow-up-type.enum';

export class CreateFollowUpDto {
    @ApiProperty({ description: 'Lead ID' })
    @IsUUID()
    @IsNotEmpty()
    leadId!: string;

    @ApiProperty({ description: 'Assigned User ID' })
    @IsUUID()
    @IsNotEmpty()
    assignedUserId!: string;

    @ApiProperty({ enum: FollowUpType, description: 'Follow-up Type' })
    @IsEnum(FollowUpType)
    @IsNotEmpty()
    followUpType!: FollowUpType;

    @ApiProperty({ description: 'Scheduled time for the follow-up' })
    @Type(() => Date)
    @IsDate()
    @IsNotEmpty()
    scheduledAt!: Date;

    @ApiPropertyOptional({ description: 'Optional operational remarks/comments', maxLength: 1000 })
    @IsString()
    @MaxLength(1000)
    @IsOptional()
    remarks?: string;
}
