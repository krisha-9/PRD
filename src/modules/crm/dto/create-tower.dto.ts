import { IsString, IsNotEmpty, IsUUID, IsInt, Min, MaxLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CreateTowerDto {
    @ApiProperty({ description: 'Project ID' })
    @IsUUID()
    @IsNotEmpty()
    projectId!: string;

    @ApiProperty({ description: 'Tower Code' })
    @IsString()
    @IsNotEmpty()
    @MaxLength(50)
    towerCode!: string;

    @ApiProperty({ description: 'Tower Name' })
    @IsString()
    @IsNotEmpty()
    @MaxLength(100)
    name!: string;

    @ApiProperty({ description: 'Total Floors' })
    @IsInt()
    @Min(1)
    totalFloors!: number;
}
