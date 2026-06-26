import { IsUUID, IsNotEmpty, IsString, IsOptional } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateChecklistDto {
    @ApiProperty({ description: 'Possession ID' })
    @IsUUID()
    @IsNotEmpty()
    possessionId!: string;

    @ApiProperty({ description: 'Name or description of the checklist item' })
    @IsString()
    @IsNotEmpty()
    checklistItem!: string;

    @ApiPropertyOptional({ description: 'Remarks' })
    @IsString()
    @IsOptional()
    remarks?: string;
}
