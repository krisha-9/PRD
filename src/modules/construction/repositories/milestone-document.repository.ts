import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BaseRepository } from '../../../core/auth/repositories/base.repository';
import { MilestoneDocument } from '../entities/milestone-document.entity';

@Injectable()
export class MilestoneDocumentRepository extends BaseRepository<MilestoneDocument> {
    constructor(
        @InjectRepository(MilestoneDocument)
        private readonly docRepo: Repository<MilestoneDocument>,
    ) {
        super(docRepo);
    }
}
