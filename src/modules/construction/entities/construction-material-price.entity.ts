import {
    Entity,
    PrimaryGeneratedColumn,
    Column,
    CreateDateColumn,
    UpdateDateColumn,
    DeleteDateColumn,
    Index,
} from 'typeorm';

@Entity('construction_material_prices')
@Index('idx_material_prices_lookup', ['materialId', 'vendorId', 'effectiveDate'])
export class ConstructionMaterialPrice {
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @Column('uuid')
    materialId!: string;

    @Column('uuid')
    vendorId!: string;

    @Column({ type: 'timestamp' })
    effectiveDate!: Date;

    @Column({
        type: 'numeric',
        precision: 15,
        scale: 2,
        transformer: {
            to: (value: number) => value,
            from: (value: string) => value ? parseFloat(value) : 0,
        },
    })
    unitPrice!: number;

    @Column({ length: 10, default: 'INR' })
    currency!: string;

    @CreateDateColumn()
    createdAt!: Date;

    @UpdateDateColumn()
    updatedAt!: Date;

    @DeleteDateColumn({ name: 'deleted_at' })
    deletedAt?: Date;
}
