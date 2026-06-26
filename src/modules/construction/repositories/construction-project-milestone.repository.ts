import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BaseRepository } from '../../../core/auth/repositories/base.repository';
import { ConstructionProjectMilestone } from '../entities/construction-project-milestone.entity';

@Injectable()
export class ConstructionProjectMilestoneRepository extends BaseRepository<ConstructionProjectMilestone> {
    constructor(
        @InjectRepository(ConstructionProjectMilestone)
        private readonly milestoneRepo: Repository<ConstructionProjectMilestone>,
    ) {
        super(milestoneRepo);
    }

    async findByProjectId(projectId: string): Promise<ConstructionProjectMilestone[]> {
        return this.milestoneRepo.find({
            where: { projectId },
            order: { level: 'ASC', sortOrder: 'ASC' },
        });
    }

    async findByParentId(parentMilestoneId: string): Promise<ConstructionProjectMilestone[]> {
        return this.milestoneRepo.find({
            where: { parentMilestoneId },
            order: { sortOrder: 'ASC' },
        });
    }
}
