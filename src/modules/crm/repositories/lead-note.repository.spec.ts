import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { LeadNote } from '../entities/lead-note.entity';
import { LeadNoteRepository } from './lead-note.repository';

describe('LeadNoteRepository', () => {
    let repository: LeadNoteRepository;
    let mockTypeormRepository: jest.Mocked<Repository<LeadNote>>;

    beforeEach(async () => {
        mockTypeormRepository = {
            metadata: {
                columns: [],
            },
            save: jest.fn(),
            find: jest.fn(),
            delete: jest.fn(),
        } as any;

        const module: TestingModule = await Test.createTestingModule({
            providers: [
                LeadNoteRepository,
                {
                    provide: getRepositoryToken(LeadNote),
                    useValue: mockTypeormRepository,
                },
            ],
        }).compile();

        repository = module.get<LeadNoteRepository>(LeadNoteRepository);
    });

    it('should be defined', () => {
        expect(repository).toBeDefined();
    });

    it('✓ should create new lead note', async () => {
        const mockNote = { id: 'note-uuid', leadId: 'lead-uuid', note: 'Interaction detail', createdBy: 'agent-id' } as LeadNote;
        mockTypeormRepository.save.mockResolvedValue(mockNote);

        const result = await repository.createNote('lead-uuid', 'Interaction detail', 'agent-id');

        expect(mockTypeormRepository.save).toHaveBeenCalledWith(
            expect.objectContaining({
                leadId: 'lead-uuid',
                note: 'Interaction detail',
                createdBy: 'agent-id',
            })
        );
        expect(result).toEqual(mockNote);
    });

    it('✓ should retrieve notes list sorted DESC', async () => {
        const mockNotes = [{ id: 'note-1' }] as LeadNote[];
        mockTypeormRepository.find.mockResolvedValue(mockNotes);

        const result = await repository.getLeadNotes('lead-uuid');

        expect(mockTypeormRepository.find).toHaveBeenCalledWith({
            where: { leadId: 'lead-uuid' },
            order: { createdAt: 'DESC' },
        });
        expect(result).toEqual(mockNotes);
    });

    it('✓ should delete lead note', async () => {
        await repository.deleteNote('note-uuid');
        expect(mockTypeormRepository.delete).toHaveBeenCalledWith('note-uuid');
    });
});
