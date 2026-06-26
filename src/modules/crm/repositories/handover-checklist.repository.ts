import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BaseRepository } from '../../../core/auth/repositories/base.repository';
import { HandoverChecklist } from '../entities/handover-checklist.entity';

@Injectable()
export class HandoverChecklistRepository extends BaseRepository<HandoverChecklist> {
    constructor(
        @InjectRepository(HandoverChecklist)
        private readonly checklistRepo: Repository<HandoverChecklist>,
    ) {
        super(checklistRepo);
    }

    async findByPossession(possessionId: string): Promise<HandoverChecklist[]> {
        return this.checklistRepo.find({
            where: { possessionId },
            order: { createdAt: 'ASC' },
        });
    }
}
