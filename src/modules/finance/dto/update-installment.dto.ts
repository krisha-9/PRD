import { IsOptional, IsNumber, Min, IsString, MaxLength, IsDateString, IsEnum } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { InstallmentStatus } from '../enums/installment-status.enum';

export class UpdateInstallmentDto {
    @ApiPropertyOptional({ description: 'Due date of the installment' })
    @IsDateString()
    @IsOptional()
    dueDate?: string;

    @ApiPropertyOptional({ description: 'Installment amount' })
    @IsNumber()
    @Min(0)
    @IsOptional()
    amount?: number;

    @ApiPropertyOptional({ enum: InstallmentStatus, description: 'Installment status' })
    @IsEnum(InstallmentStatus)
    @IsOptional()
    status?: InstallmentStatus;

    @ApiPropertyOptional({ description: 'Remarks', maxLength: 1000 })
    @IsString()
    @MaxLength(1000)
    @IsOptional()
    remarks?: string;
}
