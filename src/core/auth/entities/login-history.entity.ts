import {
    Entity,
    PrimaryGeneratedColumn,
    Column,
    CreateDateColumn,
    Index,
    ManyToOne,
    JoinColumn,
} from 'typeorm';

import { User } from './user.entity';

@Entity('login_histories')
@Index('idx_login_histories_email_attempted_at', ['email', 'attemptedAt'])
export class LoginHistory {
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @Index()
    @Column('uuid', {
        nullable: true,
    })
    userId?: string;

    @ManyToOne(() => User, {
        nullable: true,
        onDelete: 'SET NULL',
    })
    @JoinColumn({ name: 'userId' })
    user?: User;

    @Column({
        length: 255,
    })
    email!: string;

    @Column({
        default: false,
    })
    success!: boolean;

    @Column({
        nullable: true,
        type: 'text',
    })
    failureReason?: string;

    @Column({
        nullable: true,
        length: 100,
    })
    ipAddress?: string;

    @Column({
        nullable: true,
        length: 255,
    })
    userAgent?: string;

    @Column({
        nullable: true,
        length: 255,
    })
    deviceName?: string;

    @Column({
        nullable: true,
        length: 255,
    })
    browser?: string;

    @Column({
        nullable: true,
        length: 255,
    })
    operatingSystem?: string;

    @Column({
        nullable: true,
        length: 255,
    })
    location?: string;

    @CreateDateColumn()
    attemptedAt!: Date;
}