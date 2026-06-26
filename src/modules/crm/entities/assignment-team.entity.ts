import {
    Entity,
    PrimaryGeneratedColumn,
    Column,
    CreateDateColumn,
    UpdateDateColumn,
    DeleteDateColumn,
    Index,
} from 'typeorm';

@Entity('assignment_teams')
@Index('idx_assignment_teams_name', ['name'], { unique: true })
@Index('idx_assignment_teams_is_active', ['isActive'])
export class AssignmentTeam {
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @Column({
        length: 100,
    })
    name!: string;

    @Column({
        nullable: true,
        type: 'text',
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

    @DeleteDateColumn({ name: 'deleted_at' })
    deletedAt?: Date;
}
