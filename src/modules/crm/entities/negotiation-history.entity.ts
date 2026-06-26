import {
    Entity,
    PrimaryGeneratedColumn,
    Column,
    CreateDateColumn,
    ManyToOne,
    JoinColumn,
} from 'typeorm';

import { Negotiation } from './negotiation.entity';

@Entity('negotiation_histories')
export class NegotiationHistory {
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @Column('uuid')
    negotiationId!: string;

    @ManyToOne(() => Negotiation, {
        onDelete: 'CASCADE',
    })
    @JoinColumn({ name: 'negotiationId' })
    negotiation!: Negotiation;

    @Column({
        nullable: true,
        type: 'numeric',
        precision: 15,
        scale: 2,
    })
    oldOfferValue?: number;

    @Column({
        nullable: true,
        type: 'numeric',
        precision: 15,
        scale: 2,
    })
    newOfferValue?: number;

    @Column({
        nullable: true,
        type: 'numeric',
        precision: 15,
        scale: 2,
    })
    oldDiscount?: number;

    @Column({
        nullable: true,
        type: 'numeric',
        precision: 15,
        scale: 2,
    })
    newDiscount?: number;

    @Column({
        nullable: true,
        type: 'text',
    })
    remarks?: string;

    @Column('uuid', {
        nullable: true,
    })
    changedBy?: string;

    @CreateDateColumn()
    createdAt!: Date;
}
