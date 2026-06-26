import { ApiProperty } from '@nestjs/swagger';

export class RoleResponseDto {
    @ApiProperty({ example: '123e4567-e89b-12d3-a456-426614174000', description: 'Unique role identifier' })
    id!: string;

    @ApiProperty({ example: 'Sales Manager', description: 'Logical role name' })
    name!: string;

    @ApiProperty({ example: 'SALES_MANAGER', description: 'System role code' })
    code!: string;

    @ApiProperty({ example: 'Manages sales workflow and leads routing', description: 'Role description', required: false })
    description?: string;

    @ApiProperty({ example: false, description: 'True if role is system defined and protected' })
    isSystem!: boolean;

    @ApiProperty({ example: true, description: 'True if role is active' })
    isActive!: boolean;

    @ApiProperty({ example: '2026-06-24T12:00:00Z', description: 'Creation date' })
    createdAt!: Date;

    @ApiProperty({ example: '2026-06-24T12:00:00Z', description: 'Last updated date' })
    updatedAt!: Date;
}
