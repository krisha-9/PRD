import { ApiProperty } from '@nestjs/swagger';
import { PermissionAction } from '../enums/permission-action.enum';

export class PermissionResponseDto {
    @ApiProperty({ example: '123e4567-e89b-12d3-a456-426614174000', description: 'Unique permission identifier' })
    id!: string;

    @ApiProperty({ example: 'bookings', description: 'Resource name' })
    resource!: string;

    @ApiProperty({ enum: PermissionAction, example: PermissionAction.APPROVE, description: 'Action allowed on resource' })
    action!: PermissionAction;

    @ApiProperty({ example: 'Allows approving booking agreements', description: 'Permission description', required: false })
    description?: string;

    @ApiProperty({ example: true, description: 'True if permission is active' })
    isActive!: boolean;

    @ApiProperty({ example: '2026-06-24T12:00:00Z', description: 'Creation date' })
    createdAt!: Date;

    @ApiProperty({ example: '2026-06-24T12:00:00Z', description: 'Last updated date' })
    updatedAt!: Date;
}
