import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { BaseRepository } from '../../../core/auth/repositories/base.repository';
import { QualityInspectionPhoto } from '../entities/quality-inspection-photo.entity';

@Injectable()
export class QualityInspectionPhotoRepository extends BaseRepository<QualityInspectionPhoto> {
    constructor(private readonly dataSource: DataSource) {
        super(dataSource.getRepository(QualityInspectionPhoto));
    }
}
