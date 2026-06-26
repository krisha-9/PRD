import {
    Entity,
    PrimaryGeneratedColumn,
    Column,
    ManyToOne,
    JoinColumn,
    CreateDateColumn,
    Index,
} from 'typeorm';

import { User } from './user.entity';
import { Role } from './role.entity';

@Entity('user_roles')
@Index(['userId', 'roleId'], { unique: true })
@Index('idx_user_roles_role_id', ['roleId'])
export class UserRole {
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @Column('uuid')
    userId!: string;

    @Column('uuid')
    roleId!: string;

    @ManyToOne(() => User, {
        onDelete: 'CASCADE',
    })
    @JoinColumn({ name: 'userId' })
    user!: User;

    @ManyToOne(() => Role, {
        onDelete: 'CASCADE',
    })
    @JoinColumn({ name: 'roleId' })
    role!: Role;

    @CreateDateColumn()
    assignedAt!: Date;
}