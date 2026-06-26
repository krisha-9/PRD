import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { UserSession } from '../entities/user-session.entity';
import { BaseRepository } from './base.repository';

@Injectable()
export class SessionRepository extends BaseRepository<UserSession> {
    constructor(
        @InjectRepository(UserSession)
        private readonly sessionRepo: Repository<UserSession>,
    ) {
        super(sessionRepo);
    }
}
