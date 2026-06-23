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
export class Role {
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @Index()
    @Column({
        unique: true,
        length: 100,
    })
    name!: string;

    @Index()
    @Column({
        unique: true,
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

    @Column({
        nullable: true,
        length: 50,
    })
    branchId?: string;

    @CreateDateColumn()
    createdAt!: Date;

    @UpdateDateColumn()
    updatedAt!: Date;

    @DeleteDateColumn()
    deletedAt?: Date;
}