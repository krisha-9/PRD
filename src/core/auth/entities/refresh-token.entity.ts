import {
    Entity,
    PrimaryGeneratedColumn,
    Column,
    CreateDateColumn,
    ManyToOne,
    JoinColumn,
    Index,
} from 'typeorm';

import { User } from './user.entity';

@Entity('refresh_tokens')
@Index('idx_refresh_tokens_token_hash', ['tokenHash'], { unique: true })
export class RefreshToken {
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @Index()
    @Column('uuid')
    userId!: string;

    @ManyToOne(() => User, {
        onDelete: 'CASCADE',
    })
    @JoinColumn({ name: 'userId' })
    user!: User;

    @Column('uuid')
    @Index('idx_refresh_tokens_family_id')
    familyId!: string;

    @Column({
        type: 'text',
    })
    tokenHash!: string;

    @Column({
        default: false,
    })
    isRevoked!: boolean;

    @Column({
        nullable: true,
        type: 'timestamp',
    })
    revokedAt?: Date;

    @Column({
        type: 'timestamp',
    })
    expiresAt!: Date;

    @Column({
        nullable: true,
        length: 255,
    })
    deviceName?: string;

    @Column({
        nullable: true,
        length: 100,
    })
    ipAddress?: string;

    @CreateDateColumn()
    createdAt!: Date;
}