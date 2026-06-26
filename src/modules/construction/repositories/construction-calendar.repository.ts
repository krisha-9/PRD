import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BaseRepository } from '../../../core/auth/repositories/base.repository';
import { ConstructionCalendar } from '../entities/construction-calendar.entity';

@Injectable()
export class ConstructionCalendarRepository extends BaseRepository<ConstructionCalendar> {
    constructor(
        @InjectRepository(ConstructionCalendar)
        private readonly calendarRepo: Repository<ConstructionCalendar>,
    ) {
        super(calendarRepo);
    }

    async findByDate(dateStr: string): Promise<ConstructionCalendar | null> {
        return this.calendarRepo.findOne({
            where: { date: dateStr },
        });
    }

    async findInDateRange(startDateStr: string, endDateStr: string): Promise<ConstructionCalendar[]> {
        return this.repository.createQueryBuilder('cal')
            .where('cal.date >= :startDateStr', { startDateStr })
            .andWhere('cal.date <= :endDateStr', { endDateStr })
            .getMany();
    }
}
