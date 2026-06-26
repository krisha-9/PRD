import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BaseRepository } from '../../../core/auth/repositories/base.repository';
import { Project } from '../entities/project.entity';

@Injectable()
export class ProjectRepository extends BaseRepository<Project> {
    constructor(
        @InjectRepository(Project)
        private readonly projectRepo: Repository<Project>,
    ) {
        super(projectRepo);
    }

    async findByCode(projectCode: string): Promise<Project | null> {
        return this.projectRepo.findOne({
            where: { projectCode },
        });
    }

    private buildSearchQuery(filters: any) {
        const qb = this.getQueryBuilder('project');

        if (filters.status) {
            qb.andWhere('project.status = :status', { status: filters.status });
        }
        if (filters.name) {
            qb.andWhere('project.name ILIKE :name', { name: `%${filters.name}%` });
        }
        if (filters.projectCode) {
            qb.andWhere('project.projectCode = :projectCode', { projectCode: filters.projectCode });
        }

        return qb;
    }

    async search(filters: any): Promise<Project[]> {
        const qb = this.buildSearchQuery(filters);
        return qb.getMany();
    }

    async paginate(filters: any): Promise<{ items: Project[]; total: number }> {
        const qb = this.buildSearchQuery(filters);
        const page = filters.page ?? 1;
        const limit = filters.limit ?? 10;
        const skip = (page - 1) * limit;

        qb.orderBy('project.createdAt', 'DESC');
        qb.skip(skip).take(limit);

        const [items, total] = await qb.getManyAndCount();
        return { items, total };
    }
}
