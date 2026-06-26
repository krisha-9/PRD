import { PartialType } from '@nestjs/swagger';
import { CreatePossessionDto } from './create-possession.dto';
import { IsEnum, IsOptional, IsDateString, IsUUID, IsBoolean, IsString } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { PossessionStatus } from '../enums/possession-status.enum';

export class UpdatePossessionDto extends PartialType(CreatePossessionDto) {
    @ApiPropertyOptional({ enum: PossessionStatus, description: 'Possession Status' })
    @IsEnum(PossessionStatus)
    @IsOptional()
    status?: PossessionStatus;

    @ApiPropertyOptional({ description: 'Completion Date of Possession' })
    @IsDateString()
    @IsOptional()
    completedDate?: string;

    @ApiPropertyOptional({ description: 'User ID of the representative who handed over' })
    @IsUUID()
    @IsOptional()
    handoverBy?: string;

    @ApiPropertyOptional({ description: 'Whether keys have been delivered' })
    @IsBoolean()
    @IsOptional()
    keysDelivered?: boolean;
}
