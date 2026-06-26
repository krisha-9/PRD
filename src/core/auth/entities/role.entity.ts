import {
    Entity,
    PrimaryGeneratedColumn,
    Column,
    CreateDateColumn,
    UpdateDateColumn,
    DeleteDateColumn,
    Index,
} from 'typeorm';

@Entity('roles')
@Index('idx_roles_name_active', ['name'], { unique: true, where: 'deleted_at IS NULL' })
@Index('idx_roles_code_active', ['code'], { unique: true, where: 'deleted_at IS NULL' })
export class Role {
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @Column({
        length: 100,
    })
    name!: string;

    @Column({
        length: 100,
    })
    code!: string;

    @Column({
        type: 'text',
        nullable: true,
    })
    description?: string;

    @Column({
        default: false,
    })
    isSystem!: boolean;

    @Column({
        default: true,
    })
    isActive!: boolean;

    @CreateDateColumn()
    createdAt!: Date;

    @UpdateDateColumn()
    updatedAt!: Date;

    @DeleteDateColumn({ name: 'deleted_at' })
    deletedAt?: Date;
}