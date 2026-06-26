import {
    Entity,
    PrimaryGeneratedColumn,
    Column,
    CreateDateColumn,
    UpdateDateColumn,
    Index,
} from 'typeorm';
import { CalendarDayType } from '../enums/calendar-day-type.enum';

@Entity('construction_calendars')
@Index('idx_calendar_date', ['date'], { unique: true })
export class ConstructionCalendar {
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @Column({ type: 'date', unique: true })
    date!: string; // Format: 'YYYY-MM-DD'

    @Column({ type: 'boolean', default: true })
    isWorkingDay!: boolean;

    @Column({
        type: 'enum',
        enum: CalendarDayType,
        default: CalendarDayType.REGULAR_WORKDAY,
    })
    type!: CalendarDayType;

    @Column({ type: 'text', nullable: true })
    remarks?: string | null;

    @CreateDateColumn()
    createdAt!: Date;

    @UpdateDateColumn()
    updatedAt!: Date;
}
