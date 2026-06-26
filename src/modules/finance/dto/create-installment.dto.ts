import { IsUUID, IsNotEmpty, IsNumber, IsOptional, IsString, MaxLength, Min, IsDateString } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateInstallmentDto {
    @ApiProperty({ description: 'Ledger ID' })
    @IsUUID()
    @IsNotEmpty()
    ledgerId!: string;

    @ApiProperty({ description: 'Due date of the installment' })
    @IsDateString()
    @IsNotEmpty()
    dueDate!: string;

    @ApiProperty({ description: 'Installment amount' })
    @IsNumber()
    @Min(0)
    @IsNotEmpty()
    amount!: number;

    @ApiPropertyOptional({ description: 'Remarks', maxLength: 1000 })
    @IsString()
    @MaxLength(1000)
    @IsOptional()
    remarks?: string;
}
