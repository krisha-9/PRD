import {
    Entity,
    PrimaryGeneratedColumn,
    Column,
    CreateDateColumn,
    UpdateDateColumn,
    DeleteDateColumn,
    Index,
} from 'typeorm';

import { UserStatus } from '../enums/user-status.enum';
import { UserType } from '../enums/user-type.enum';
import { FinancialSecurityStatus } from '../enums/financial-security-status.enum';

@Entity('users')
@Index('idx_users_email_active', ['email'], { unique: true, where: 'deleted_at IS NULL' })
@Index('idx_users_phone_active', ['phone'], { unique: true, where: 'deleted_at IS NULL' })
export class User {
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @Column({
        nullable: true,
        length: 50,
    })
    employeeCode?: string;

    @Column({
        length: 100,
    })
    firstName!: string;

    @Column({
        nullable: true,
        length: 100,
    })
    lastName?: string;

    @Column({
        length: 255,
    })
    email!: string;

    @Column({
        length: 20,
    })
    phone!: string;

    @Column()
    passwordHash!: string;

    @Column({
        nullable: true,
        length: 255,
        name: 'financial_security_password_hash',
    })
    financialSecurityPasswordHash?: string | null;

    @Column({
        nullable: true,
        type: 'timestamp',
        name: 'financial_security_locked_until',
    })
    financialSecurityLockedUntil?: Date | null;

    @Index()
    @Column({
        type: 'enum',
        enum: FinancialSecurityStatus,
        default: FinancialSecurityStatus.ACTIVE,
        name: 'financial_security_status',
    })
    financialSecurityStatus!: FinancialSecurityStatus;

    @Index()
    @Column({
        type: 'enum',
        enum: UserStatus,
        default: UserStatus.PENDING,
    })
    status!: UserStatus;

    @Index()
    @Column({
        type: 'enum',
        enum: UserType,
    })
    userType!: UserType;

    @Column({
        nullable: true,
        type: 'text',
    })
    profileImage?: string;

    @Column({
        default: false,
    })
    emailVerified!: boolean;

    @Column({
        default: false,
    })
    phoneVerified!: boolean;

    @Column({
        nullable: true,
        type: 'timestamp',
    })
    lastLoginAt?: Date;

    @CreateDateColumn()
    createdAt!: Date;

    @UpdateDateColumn()
    updatedAt!: Date;

    @DeleteDateColumn({ name: 'deleted_at' })
    deletedAt?: Date;
}