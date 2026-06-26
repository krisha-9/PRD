import { IsOptional, IsString } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class CompleteFollowUpDto {
    @ApiPropertyOptional({ description: 'Outcome of the follow-up' })
    @IsString()
    @IsOptional()
    outcome?: string;
}
