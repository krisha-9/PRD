import { IsNotEmpty, IsDate } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty } from '@nestjs/swagger';

export class RescheduleSiteVisitDto {
    @ApiProperty({ description: 'New visit date and time' })
    @Type(() => Date)
    @IsDate()
    @IsNotEmpty()
    visitDate!: Date;
}
