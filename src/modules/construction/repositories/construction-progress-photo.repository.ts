import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BaseRepository } from '../../../core/auth/repositories/base.repository';
import { ConstructionProgressPhoto } from '../entities/construction-progress-photo.entity';

@Injectable()
export class ConstructionProgressPhotoRepository extends BaseRepository<ConstructionProgressPhoto> {
    constructor(
        @InjectRepository(ConstructionProgressPhoto)
        private readonly progressPhotoRepo: Repository<ConstructionProgressPhoto>,
    ) {
        super(progressPhotoRepo);
    }
}
