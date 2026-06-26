import {
    Entity,
    PrimaryGeneratedColumn,
    Column,
    CreateDateColumn,
    UpdateDateColumn,
    DeleteDateColumn,
    Index,
} from 'typeorm';
import { ProjectStatus } from '../enums/project-status.enum';

@Entity('projects')
@Index('idx_projects_project_code', ['projectCode'], { unique: true })
@Index('idx_projects_status', ['status'])
@Index('idx_projects_name', ['name'])
export class Project {
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @Column({
        unique: true,
        length: 100,
    })
    projectCode!: string;

    @Column({
        length: 255,
    })
    name!: string;

    @Column({
        type: 'text',
        nullable: true,
    })
    description?: string;

    @Column({
        type: 'enum',
        enum: ProjectStatus,
        default: ProjectStatus.ACTIVE,
    })
    status!: ProjectStatus;

    @Column({
        length: 255,
        nullable: true,
    })
    location?: string;

    @Column({
        type: 'timestamp',
        nullable: true,
    })
    launchDate?: Date;

    @Column({
        type: 'timestamp',
        nullable: true,
    })
    completionDate?: Date;

    @Column('uuid', {
        nullable: true,
    })
    createdBy?: string;

    @Column('uuid', {
        nullable: true,
    })
    updatedBy?: string;

    @CreateDateColumn()
    createdAt!: Date;

    @UpdateDateColumn()
    updatedAt!: Date;

    @DeleteDateColumn({ name: 'deleted_at' })
    deletedAt?: Date;
}
