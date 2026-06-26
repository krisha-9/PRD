import {
    Entity,
    PrimaryGeneratedColumn,
    Column,
    ManyToOne,
    JoinColumn,
    CreateDateColumn,
    Index,
} from 'typeorm';

import { Role } from './role.entity';
import { Permission } from './permission.entity';

@Entity('role_permissions')
@Index(['roleId', 'permissionId'], { unique: true })
@Index('idx_role_permissions_permission_id', ['permissionId'])
export class RolePermission {
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @Column('uuid')
    roleId!: string;

    @Column('uuid')
    permissionId!: string;

    @ManyToOne(() => Role, {
        onDelete: 'CASCADE',
    })
    @JoinColumn({ name: 'roleId' })
    role!: Role;

    @ManyToOne(() => Permission, {
        onDelete: 'CASCADE',
    })
    @JoinColumn({ name: 'permissionId' })
    permission!: Permission;

    @CreateDateColumn()
    createdAt!: Date;
}