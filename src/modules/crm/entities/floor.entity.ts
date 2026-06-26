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
import { Tower } from './tower.entity';

@Entity('floors')
@Index('idx_floors_tower_floor', ['towerId', 'floorNumber'], { unique: true })
export class Floor {
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @Column('uuid')
    towerId!: string;

    @ManyToOne(() => Tower, {
        onDelete: 'CASCADE',
    })
    @JoinColumn({ name: 'towerId' })
    tower!: Tower;

    @Column({
        type: 'integer',
    })
    floorNumber!: number;

    @CreateDateColumn()
    createdAt!: Date;

    @UpdateDateColumn()
    updatedAt!: Date;

    @DeleteDateColumn({ name: 'deleted_at' })
    deletedAt?: Date;
}
