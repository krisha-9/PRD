import { ApiProperty } from '@nestjs/swagger';
import { UserStatus } from '../enums/user-status.enum';
import { UserType } from '../enums/user-type.enum';

export class UserResponseDto {
    @ApiProperty({ example: '123e4567-e89b-12d3-a456-426614174000', description: 'Unique user identifier' })
    id!: string;

    @ApiProperty({ example: 'user@example.com', description: 'User email' })
    email!: string;

    @ApiProperty({ example: 'John', description: 'First name' })
    firstName!: string;

    @ApiProperty({ example: 'Doe', description: 'Last name', required: false })
    lastName?: string;

    @ApiProperty({ example: 'EMP-001', description: 'Employee code', required: false })
    employeeCode?: string;

    @ApiProperty({ example: '+1234567890', description: 'Phone number' })
    phone!: string;

    @ApiProperty({ enum: UserStatus, example: UserStatus.ACTIVE, description: 'User status' })
    status!: UserStatus;

    @ApiProperty({ enum: UserType, example: UserType.CUSTOMER, description: 'User type' })
    userType!: UserType;

    @ApiProperty({ example: '2026-06-24T12:00:00Z', description: 'Creation date' })
    createdAt!: Date;

    @ApiProperty({ example: '2026-06-24T12:00:00Z', description: 'Last updated date' })
    updatedAt!: Date;
}
