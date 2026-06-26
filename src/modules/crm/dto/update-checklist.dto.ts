import { IsBoolean, IsOptional, IsString } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class UpdateChecklistDto {
    @ApiPropertyOptional({ description: 'Completion status of checklist item' })
    @IsBoolean()
    @IsOptional()
    completed?: boolean;

    @ApiPropertyOptional({ description: 'Remarks' })
    @IsString()
    @IsOptional()
    remarks?: string;
}
