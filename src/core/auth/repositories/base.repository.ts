import { Repository, SelectQueryBuilder, ObjectLiteral } from 'typeorm';

export abstract class BaseRepository<T extends ObjectLiteral> {
    constructor(protected readonly repository: Repository<T>) {}

    /**
     * Creates a SelectQueryBuilder and automatically applies deletedAt IS NULL filtering
     * if the entity has a DeleteDateColumn configured.
     */
    public getQueryBuilder(alias: string): SelectQueryBuilder<T> {
        const qb = this.repository.createQueryBuilder(alias);
        
        const hasDeletedAt = this.repository.metadata.columns.some(
            (col) => col.propertyName === 'deletedAt'
        );

        if (hasDeletedAt) {
            qb.andWhere(`${alias}.deletedAt IS NULL`);
        }

        return qb;
    }

    /**
     * Find entity by ID, automatically respecting soft-delete.
     */
    async findById(id: string): Promise<T | null> {
        return this.repository.findOne({
            where: { id } as any,
        });
    }

    /**
     * Find all entities, automatically respecting soft-delete.
     */
    async findAll(): Promise<T[]> {
        return this.repository.find();
    }

    /**
     * Save an entity or entities.
     */
    async save(entity: T): Promise<T> {
        return this.repository.save(entity);
    }

    /**
     * Update an entity by ID.
     */
    async update(id: string, partialEntity: any): Promise<void> {
        await this.repository.update(id, partialEntity);
    }

    /**
     * Soft-delete an entity by ID.
     */
    async softDelete(id: string): Promise<void> {
        await this.repository.softDelete(id);
    }

    /**
     * Hard-delete an entity by ID.
     */
    async delete(id: string): Promise<void> {
        await this.repository.delete(id);
    }
}
