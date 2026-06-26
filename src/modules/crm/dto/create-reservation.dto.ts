import { IsUUID, IsNotEmpty, IsDateString } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CreateReservationDto {
    @ApiProperty({ description: 'Unit ID' })
    @IsUUID()
    @IsNotEmpty()
    unitId!: string;

    @ApiProperty({ description: 'Lead ID' })
    @IsUUID()
    @IsNotEmpty()
    leadId!: string;

    @ApiProperty({ description: 'Reservation expiry date-time' })
    @IsDateString()
    @IsNotEmpty()
    reservationExpiryAt!: string;
}
