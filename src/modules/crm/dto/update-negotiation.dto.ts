import { PartialType, ApiPropertyOptional } from '@nestjs/swagger';
import { CreateNegotiationDto } from './create-negotiation.dto';
import { IsNumber, IsOptional, IsString, MaxLength, Min, Max } from 'class-validator';

export class UpdateNegotiationDto extends PartialType(CreateNegotiationDto) {
    @ApiPropertyOptional({ description: 'Offered deal value' })
    @IsNumber()
    @Min(0)
    @IsOptional()
    offeredValue?: number;

    @ApiPropertyOptional({ description: 'Offered discount amount' })
    @IsNumber()
    @Min(0)
    @IsOptional()
    discountAmount?: number;

    @ApiPropertyOptional({ description: 'Offered discount percentage' })
    @IsNumber()
    @Min(0)
    @Max(100)
    @IsOptional()
    discountPercentage?: number;

    @ApiPropertyOptional({ description: 'Remarks explaining the offer change' })
    @IsString()
    @MaxLength(1000)
    @IsOptional()
    remarks?: string;
}
