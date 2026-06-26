import {
    Entity,
    PrimaryGeneratedColumn,
    Column,
    CreateDateColumn,
    Index,
    ManyToOne,
    JoinColumn,
} from 'typeorm';

import { AssignmentTeam } from './assignment-team.entity';

@Entity('team_members')
@Index('idx_team_members_team_id', ['teamId'])
@Index('idx_team_members_user_id', ['userId'])
@Index('idx_team_members_composite', ['teamId', 'userId'], { unique: true })
export class TeamMember {
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @Column('uuid')
    teamId!: string;

    @ManyToOne(() => AssignmentTeam, {
        onDelete: 'CASCADE',
    })
    @JoinColumn({ name: 'teamId' })
    team!: AssignmentTeam;

    @Column('uuid')
    userId!: string;

    @Column({
        default: true,
    })
    isActive!: boolean;

    @CreateDateColumn()
    joinedAt!: Date;
}
