import {
    Entity,
    PrimaryGeneratedColumn,
    Column,
    CreateDateColumn,
    UpdateDateColumn,
    DeleteDateColumn,
    Index,
} from 'typeorm';

import { PermissionAction } from '../enums/permission-action.enum';

@Entity('permissions')
@Index(['resource', 'action'], { unique: true })
export class Permission {
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @Column({
        length: 100,
    })
    resource!: string;

    @Column({
        type: 'enum',
        enum: PermissionAction,
    })
    action!: PermissionAction;

    @Column({
        type: 'text',
        nullable: true,
    })
    description?: string;

    @Column({
        default: true,
    })
    isActive!: boolean;

    @CreateDateColumn()
    createdAt!: Date;

    @UpdateDateColumn()
    updatedAt!: Date;

    @DeleteDateColumn()
    deletedAt?: Date;
}