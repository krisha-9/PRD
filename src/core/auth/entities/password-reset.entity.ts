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

@Entity('password_resets')
@Index('idx_password_resets_token_hash', ['tokenHash'], { unique: true })
export class PasswordReset {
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
        type: 'text',
    })
    tokenHash!: string;

    @Column({
        default: false,
    })
    isUsed!: boolean;

    @Column({
        nullable: true,
        type: 'timestamp',
    })
    usedAt?: Date;

    @Column({
        type: 'timestamp',
    })
    expiresAt!: Date;

    @Column({
        nullable: true,
        length: 100,
    })
    requestedIp?: string;

    @CreateDateColumn()
    createdAt!: Date;
}