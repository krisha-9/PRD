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
import { Tower } from './tower.entity';
import { Floor } from './floor.entity';
import { UnitStatus } from '../enums/unit-status.enum';

@Entity('units')
@Index('idx_units_project_id', ['projectId'])
@Index('idx_units_tower_id', ['towerId'])
@Index('idx_units_floor_id', ['floorId'])
@Index('idx_units_status', ['status'])
@Index('idx_units_unit_number', ['unitNumber'])
export class Unit {
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @Column('uuid')
    projectId!: string;

    @ManyToOne(() => Project, {
        onDelete: 'CASCADE',
    })
    @JoinColumn({ name: 'projectId' })
    project!: Project;

    @Column('uuid')
    towerId!: string;

    @ManyToOne(() => Tower, {
        onDelete: 'CASCADE',
    })
    @JoinColumn({ name: 'towerId' })
    tower!: Tower;

    @Column('uuid')
    floorId!: string;

    @ManyToOne(() => Floor, {
        onDelete: 'CASCADE',
    })
    @JoinColumn({ name: 'floorId' })
    floor!: Floor;

    @Column({
        length: 50,
    })
    unitNumber!: string;

    @Column({
        length: 100,
    })
    unitType!: string;

    @Column({
        type: 'numeric',
        precision: 10,
        scale: 2,
    })
    carpetArea!: number;

    @Column({
        type: 'numeric',
        precision: 10,
        scale: 2,
    })
    builtUpArea!: number;

    @Column({
        type: 'numeric',
        precision: 10,
        scale: 2,
    })
    superBuiltUpArea!: number;

    @Column({
        type: 'numeric',
        precision: 15,
        scale: 2,
    })
    basePrice!: number;

    @Column({
        type: 'enum',
        enum: UnitStatus,
        default: UnitStatus.AVAILABLE,
    })
    status!: UnitStatus;

    @Column({
        type: 'boolean',
        default: false,
    })
    isCornerUnit!: boolean;

    @Column({
        type: 'boolean',
        default: false,
    })
    isGardenFacing!: boolean;

    @Column({
        type: 'boolean',
        default: false,
    })
    isRoadFacing!: boolean;

    @Column({
        type: 'jsonb',
        nullable: true,
    })
    metadata?: Record<string, any>;

    @CreateDateColumn()
    createdAt!: Date;

    @UpdateDateColumn()
    updatedAt!: Date;

    @DeleteDateColumn({ name: 'deleted_at' })
    deletedAt?: Date;
}
