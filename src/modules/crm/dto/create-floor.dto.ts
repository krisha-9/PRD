import { IsNotEmpty, IsUUID, IsInt } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CreateFloorDto {
    @ApiProperty({ description: 'Tower ID' })
    @IsUUID()
    @IsNotEmpty()
    towerId!: string;

    @ApiProperty({ description: 'Floor Number' })
    @IsInt()
    @IsNotEmpty()
    floorNumber!: number;
}
