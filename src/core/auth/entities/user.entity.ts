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

@Entity('users')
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

    @Index()
    @Column({
        unique: true,
        length: 255,
    })
    email!: string;

    @Index()
    @Column({
        unique: true,
        length: 20,
    })
    phone!: string;

    @Column()
    passwordHash!: string;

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

    @DeleteDateColumn()
    deletedAt?: Date;
}