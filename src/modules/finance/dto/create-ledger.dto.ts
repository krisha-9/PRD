import { IsUUID, IsNotEmpty, IsNumber, Min } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CreateLedgerDto {
    @ApiProperty({ description: 'Booking ID' })
    @IsUUID()
    @IsNotEmpty()
    bookingId!: string;

    @ApiProperty({ description: 'Customer ID' })
    @IsUUID()
    @IsNotEmpty()
    customerId!: string;

    @ApiProperty({ description: 'Total ledger amount' })
    @IsNumber()
    @Min(0)
    @IsNotEmpty()
    totalAmount!: number;
}
