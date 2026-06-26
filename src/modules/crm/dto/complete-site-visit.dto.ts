import { IsEnum, IsString, IsBoolean, IsOptional, MaxLength, IsNotEmpty } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { SiteVisitFeedback } from '../enums/site-visit-feedback.enum';

export class CompleteSiteVisitDto {
    @ApiProperty({ enum: SiteVisitFeedback, description: 'Feedback from the customer' })
    @IsEnum(SiteVisitFeedback)
    @IsNotEmpty()
    feedback!: SiteVisitFeedback;

    @ApiPropertyOptional({ description: 'Remarks from the customer', maxLength: 1000 })
    @IsString()
    @MaxLength(1000)
    @IsOptional()
    customerRemarks?: string;

    @ApiPropertyOptional({ description: 'Remarks from the sales agent', maxLength: 1000 })
    @IsString()
    @MaxLength(1000)
    @IsOptional()
    salesRemarks?: string;

    @ApiProperty({ description: 'Whether the customer attended the visit', default: true })
    @IsBoolean()
    @IsNotEmpty()
    attended!: boolean;
}
