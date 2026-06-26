import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BaseRepository } from '../../../core/auth/repositories/base.repository';
import { AssignmentTeam } from '../entities/assignment-team.entity';

@Injectable()
export class AssignmentTeamRepository extends BaseRepository<AssignmentTeam> {
    constructor(
        @InjectRepository(AssignmentTeam)
        private readonly assignmentTeamRepo: Repository<AssignmentTeam>,
    ) {
        super(assignmentTeamRepo);
    }
}
