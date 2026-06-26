import {
    Entity,
    PrimaryGeneratedColumn,
    Column,
    CreateDateColumn,
    Index,
    ManyToOne,
    JoinColumn,
} from 'typeorm';

import { User } from './user.entity';
import { AuditEventType } from '../enums/audit-event-type.enum';

@Entity('audit_events')
@Index('idx_audit_events_entity', ['entityType', 'entityId'])
@Index('idx_audit_events_created_at', ['createdAt'])
@Index('idx_audit_events_correlation_id', ['correlationId'])
export class AuditEvent {
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @Index()
    @Column('uuid', {
        nullable: true,
    })
    userId?: string;

    @Column({
        nullable: true,
        length: 100,
        name: 'correlation_id',
    })
    correlationId?: string;

    @ManyToOne(() => User, {
        nullable: true,
        onDelete: 'SET NULL',
    })
    @JoinColumn({ name: 'userId' })
    user?: User;

    @Index()
    @Column({
        type: 'enum',
        enum: AuditEventType,
    })
    eventType!: AuditEventType;

    @Column({
        length: 100,
    })
    module!: string;

    @Column({
        length: 100,
    })
    action!: string;

    @Column({
        nullable: true,
        length: 100,
    })
    entityType?: string;

    @Column({
        nullable: true,
        length: 100,
    })
    entityId?: string;

    @Column({
        nullable: true,
        type: 'jsonb',
    })
    metadata?: Record<string, any>;

    @Column({
        nullable: true,
        length: 100,
    })
    ipAddress?: string;

    @Column({
        nullable: true,
        type: 'text',
    })
    userAgent?: string;

    @CreateDateColumn()
    createdAt!: Date;
}