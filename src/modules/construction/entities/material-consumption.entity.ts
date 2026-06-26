import {
    Entity,
    PrimaryGeneratedColumn,
    Column,
    CreateDateColumn,
    UpdateDateColumn,
    DeleteDateColumn,
    Index,
} from 'typeorm';

@Entity('material_consumptions')
@Index('idx_consumptions_project_id', ['projectId'])
@Index('idx_consumptions_milestone_id', ['milestoneId'])
@Index('idx_consumptions_material_id', ['materialId'])
export class MaterialConsumption {
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @Column('uuid')
    projectId!: string;

    @Column('uuid')
    milestoneId!: string;

    @Column('uuid')
    materialId!: string;

    @Column({
        type: 'numeric',
        precision: 15,
        scale: 4,
        transformer: {
            to: (value: number) => value,
            from: (value: string) => value ? parseFloat(value) : 0,
        },
    })
    quantityConsumed!: number;

    @Column('uuid')
    consumedBy!: string;

    @Column({ type: 'timestamp' })
    consumedAt!: Date;

    @CreateDateColumn()
    createdAt!: Date;

    @UpdateDateColumn()
    updatedAt!: Date;

    @DeleteDateColumn({ name: 'deleted_at' })
    deletedAt?: Date;
}
