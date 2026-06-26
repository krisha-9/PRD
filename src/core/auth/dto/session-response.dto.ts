import { ApiProperty } from '@nestjs/swagger';
import { SessionStatus } from '../enums/session-status.enum';

export class SessionResponseDto {
    @ApiProperty({ example: '123e4567-e89b-12d3-a456-426614174000', description: 'Session identifier' })
    id!: string;

    @ApiProperty({ example: '123e4567-e89b-12d3-a456-426614174000', description: 'Associated User ID' })
    userId!: string;

    @ApiProperty({ example: 'iPhone 13', description: 'Client device name', required: false })
    deviceName?: string;

    @ApiProperty({ example: 'Safari', description: 'Client browser name', required: false })
    browser?: string;

    @ApiProperty({ example: 'iOS 15', description: 'Client operating system', required: false })
    operatingSystem?: string;

    @ApiProperty({ example: '192.168.1.1', description: 'Client IP address', required: false })
    ipAddress?: string;

    @ApiProperty({ example: 'New York, USA', description: 'Client geographical location', required: false })
    location?: string;

    @ApiProperty({ enum: SessionStatus, example: SessionStatus.ACTIVE, description: 'Current session status' })
    status!: SessionStatus;

    @ApiProperty({ example: '2026-06-24T12:00:00Z', description: 'Last active timestamp', required: false })
    lastActivityAt?: Date;

    @ApiProperty({ example: '2026-06-24T12:00:00Z', description: 'Expiration date', required: false })
    expiresAt?: Date;

    @ApiProperty({ example: '2026-06-24T12:00:00Z', description: 'Revocation date', required: false })
    revokedAt?: Date;

    @ApiProperty({ example: 'SYSTEM', description: 'Actor who revoked the session', required: false })
    revokedBy?: string;

    @ApiProperty({ example: '2026-06-24T12:00:00Z', description: 'Creation date' })
    createdAt!: Date;

    @ApiProperty({ example: '2026-06-24T12:00:00Z', description: 'Last updated date' })
    updatedAt!: Date;
}
