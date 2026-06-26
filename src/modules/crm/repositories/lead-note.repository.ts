import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BaseRepository } from '../../../core/auth/repositories/base.repository';
import { LeadNote } from '../entities/lead-note.entity';

@Injectable()
export class LeadNoteRepository extends BaseRepository<LeadNote> {
    constructor(
        @InjectRepository(LeadNote)
        private readonly leadNoteRepo: Repository<LeadNote>,
    ) {
        super(leadNoteRepo);
    }

    /**
     * Creates and saves a new LeadNote entity.
     */
    async createNote(leadId: string, note: string, createdBy: string): Promise<LeadNote> {
        const leadNote = new LeadNote();
        leadNote.leadId = leadId;
        leadNote.note = note;
        leadNote.createdBy = createdBy;
        return this.leadNoteRepo.save(leadNote);
    }

    /**
     * Retrieves all lead notes for a given lead, sorted newest first.
     */
    async getLeadNotes(leadId: string): Promise<LeadNote[]> {
        return this.leadNoteRepo.find({
            where: { leadId },
            order: { createdAt: 'DESC' },
        });
    }

    /**
     * Permanently deletes a lead note by its ID.
     */
    async deleteNote(id: string): Promise<void> {
        await this.leadNoteRepo.delete(id);
    }
}
