import {
    Entity,
    PrimaryGeneratedColumn,
    Column,
    CreateDateColumn,
    UpdateDateColumn,
    DeleteDateColumn,
    Index,
} from 'typeorm';
import { OwnershipStatus } from '../enums/ownership-status.enum';
import { OwnershipType } from '../enums/ownership-type.enum';

@Entity('property_owners')
@Index('idx_property_owners_customer_id', ['customerId'])
@Index('idx_property_owners_booking_id', ['bookingId'])
@Index('idx_property_owners_unit_id', ['unitId'])
@Index('idx_property_owners_project_id', ['projectId'])
export class PropertyOwner {
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @Column('uuid')
    customerId!: string;

    @Column('uuid')
    bookingId!: string;

    @Column('uuid')
    unitId!: string;

    @Column('uuid')
    projectId!: string;

    @Column({
        type: 'enum',
        enum: OwnershipStatus,
        default: OwnershipStatus.ACTIVE,
    })
    ownershipStatus!: OwnershipStatus;

    @Column({
        type: 'timestamp',
    })
    ownershipStartDate!: Date;

    @Column({
        type: 'timestamp',
        nullable: true,
    })
    ownershipEndDate?: Date | null;

    @Column({
        type: 'enum',
        enum: OwnershipType,
        default: OwnershipType.PRIMARY,
    })
    ownershipType!: OwnershipType;

    @Column({
        type: 'text',
        nullable: true,
    })
    remarks?: string | null;

    @CreateDateColumn()
    createdAt!: Date;

    @UpdateDateColumn()
    updatedAt!: Date;

    @DeleteDateColumn({ name: 'deleted_at' })
    deletedAt?: Date;
}
