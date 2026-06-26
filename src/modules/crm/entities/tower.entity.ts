import {
    Entity,
    PrimaryGeneratedColumn,
    Column,
    CreateDateColumn,
    UpdateDateColumn,
    DeleteDateColumn,
    Index,
    ManyToOne,
    JoinColumn,
} from 'typeorm';
import { Project } from './project.entity';

@Entity('towers')
@Index('idx_towers_project_id', ['projectId'])
@Index('idx_towers_tower_code', ['towerCode'])
export class Tower {
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @Column('uuid')
    projectId!: string;

    @ManyToOne(() => Project, {
        onDelete: 'CASCADE',
    })
    @JoinColumn({ name: 'projectId' })
    project!: Project;

    @Column({
        length: 50,
    })
    towerCode!: string;

    @Column({
        length: 100,
    })
    name!: string;

    @Column({
        type: 'integer',
    })
    totalFloors!: number;

    @CreateDateColumn()
    createdAt!: Date;

    @UpdateDateColumn()
    updatedAt!: Date;

    @DeleteDateColumn({ name: 'deleted_at' })
    deletedAt?: Date;
}
