import {
    Entity,
    PrimaryGeneratedColumn,
    Column,
    CreateDateColumn,
    Index,
} from 'typeorm';
import { FinancialSecurityEvent } from '../enums/financial-security-event.enum';

@Entity('financial_security_logs')
@Index('idx_financial_security_logs_user_id', ['userId'])
@Index('idx_financial_security_logs_created_at', ['createdAt'])
export class FinancialSecurityLog {
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @Column('uuid', { name: 'user_id' })
    userId!: string;

    @Column({
        type: 'enum',
        enum: FinancialSecurityEvent,
        name: 'event_type',
    })
    eventType!: FinancialSecurityEvent;

    @Column({
        length: 100,
        name: 'ip_address',
    })
    ipAddress!: string;

    @Column({
        type: 'text',
        name: 'device_info',
    })
    deviceInfo!: string;

    @Column({
        type: 'integer',
        default: 0,
        name: 'failure_count',
    })
    failureCount!: number;

    @Column({
        nullable: true,
        type: 'jsonb',
    })
    metadata?: Record<string, any> | null;

    @CreateDateColumn({ name: 'created_at' })
    createdAt!: Date;
}
