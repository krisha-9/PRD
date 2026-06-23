import {
    Entity,
    PrimaryGeneratedColumn,
    Column,
    CreateDateColumn,
    UpdateDateColumn,
    ManyToOne,
    JoinColumn,
    Index,
} from 'typeorm';

import { User } from './user.entity';
import { SessionStatus } from '../enums/session-status.enum';

@Entity('user_sessions')
export class UserSession {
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

    @Column({
        length: 255,
        nullable: true,
    })
    deviceName?: string;

    @Column({
        length: 255,
        nullable: true,
    })
    browser?: string;

    @Column({
        length: 255,
        nullable: true,
    })
    operatingSystem?: string;

    @Column({
        length: 100,
        nullable: true,
    })
    ipAddress?: string;

    @Column({
        length: 255,
        nullable: true,
    })
    location?: string;

    @Column({
        type: 'enum',
        enum: SessionStatus,
        default: SessionStatus.ACTIVE,
    })
    status!: SessionStatus;

    @Column({
        type: 'timestamp',
        nullable: true,
    })
    lastActivityAt?: Date;

    @Column({
        type: 'timestamp',
        nullable: true,
    })
    expiresAt?: Date;

    @CreateDateColumn()
    createdAt!: Date;

    @UpdateDateColumn()
    updatedAt!: Date;
}