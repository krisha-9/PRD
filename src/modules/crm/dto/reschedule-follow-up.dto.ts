import { IsNotEmpty, IsDate } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty } from '@nestjs/swagger';

export class RescheduleFollowUpDto {
    @ApiProperty({ description: 'New scheduled time for the follow-up' })
    @Type(() => Date)
    @IsDate()
    @IsNotEmpty()
    scheduledAt!: Date;
}
