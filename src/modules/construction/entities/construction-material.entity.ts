import {
    Entity,
    PrimaryGeneratedColumn,
    Column,
    CreateDateColumn,
    UpdateDateColumn,
    DeleteDateColumn,
    Index,
} from 'typeorm';

@Entity('construction_materials')
@Index('idx_materials_code', ['materialCode'], { unique: true })
export class ConstructionMaterial {
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @Column({ length: 50, unique: true })
    materialCode!: string;

    @Column({ length: 255 })
    materialName!: string;

    @Column({ length: 20 })
    unitOfMeasure!: string;

    @Column({ type: 'text', nullable: true })
    description?: string | null;

    @CreateDateColumn()
    createdAt!: Date;

    @UpdateDateColumn()
    updatedAt!: Date;

    @DeleteDateColumn({ name: 'deleted_at' })
    deletedAt?: Date;
}
