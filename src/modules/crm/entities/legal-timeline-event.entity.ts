import {
    Entity,
    PrimaryGeneratedColumn,
    Column,
    CreateDateColumn,
    Index,
} from 'typeorm';

@Entity('legal_timeline_events')
@Index('idx_legal_timeline_customer_id', ['customerId'])
@Index('idx_legal_timeline_booking_id', ['bookingId'])
@Index('idx_legal_timeline_entity', ['entityType', 'entityId'])
export class LegalTimelineEvent {
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @Column({
        length: 100,
    })
    entityType!: string;

    @Column({
        length: 100,
    })
    entityId!: string;

    @Column('uuid')
    customerId!: string;

    @Column('uuid')
    bookingId!: string;

    @Column({
        length: 100,
    })
    eventName!: string;

    @Column({
        type: 'timestamp',
    })
    eventTime!: Date;

    @Column({
        type: 'jsonb',
        nullable: true,
    })
    metadata?: Record<string, any> | null;

    @CreateDateColumn()
    createdAt!: Date;
}
