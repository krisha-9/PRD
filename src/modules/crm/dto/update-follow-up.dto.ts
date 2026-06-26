import { PartialType, ApiPropertyOptional } from '@nestjs/swagger';
import { CreateFollowUpDto } from './create-follow-up.dto';
import { IsOptional, IsString, MaxLength } from 'class-validator';

export class UpdateFollowUpDto extends PartialType(CreateFollowUpDto) {
    @ApiPropertyOptional({ description: 'Outcome of the follow-up', maxLength: 1000 })
    @IsString()
    @MaxLength(1000)
    @IsOptional()
    outcome?: string;
}
