import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConfigModule } from '@nestjs/config';
import { FinanceModule } from '../finance/finance.module';

// Lead / CRM Entities
import { Lead } from './entities/lead.entity';
import { LeadNote } from './entities/lead-note.entity';
import { LeadAssignment } from './entities/lead-assignment.entity';
import { AssignmentTeam } from './entities/assignment-team.entity';
import { TeamMember } from './entities/team-member.entity';
import { FollowUp } from './entities/follow-up.entity';
import { SiteVisit } from './entities/site-visit.entity';
import { Negotiation } from './entities/negotiation.entity';
import { NegotiationHistory } from './entities/negotiation-history.entity';
import { Booking } from './entities/booking.entity';
import { Customer } from './entities/customer.entity';

// Phase 3B entities
import { Project } from './entities/project.entity';
import { Tower } from './entities/tower.entity';
import { Floor } from './entities/floor.entity';
import { Unit } from './entities/unit.entity';
import { UnitReservation } from './entities/unit-reservation.entity';

// Phase 3C entities
import { Agreement } from './entities/agreement.entity';
import { CustomerDocument } from './entities/customer-document.entity';
import { Registration } from './entities/registration.entity';
import { Possession } from './entities/possession.entity';
import { HandoverChecklist } from './entities/handover-checklist.entity';
import { PropertyOwner } from './entities/property-owner.entity';
import { LegalTimelineEvent } from './entities/legal-timeline-event.entity';

// Lead / CRM Repositories
import { LeadRepository } from './repositories/lead.repository';
import { LeadNoteRepository } from './repositories/lead-note.repository';
import { LeadAssignmentRepository } from './repositories/lead-assignment.repository';
import { AssignmentTeamRepository } from './repositories/assignment-team.repository';
import { TeamMemberRepository } from './repositories/team-member.repository';
import { FollowUpRepository } from './repositories/follow-up.repository';
import { SiteVisitRepository } from './repositories/site-visit.repository';
import { NegotiationRepository } from './repositories/negotiation.repository';
import { BookingRepository } from './repositories/booking.repository';
import { CustomerRepository } from './repositories/customer.repository';

// Phase 3B repositories
import { ProjectRepository } from './repositories/project.repository';
import { UnitRepository } from './repositories/unit.repository';
import { ReservationRepository } from './repositories/reservation.repository';

// Phase 3C repositories
import { AgreementRepository } from './repositories/agreement.repository';
import { CustomerDocumentRepository } from './repositories/customer-document.repository';
import { RegistrationRepository } from './repositories/registration.repository';
import { PossessionRepository } from './repositories/possession.repository';
import { HandoverChecklistRepository } from './repositories/handover-checklist.repository';
import { PropertyOwnerRepository } from './repositories/property-owner.repository';
import { LegalTimelineEventRepository } from './repositories/legal-timeline-event.repository';

// Lead / CRM Services
import { LeadsService } from './services/leads.service';
import { RoundRobinService } from './services/round-robin.service';
import { LeadAssignmentService } from './services/lead-assignment.service';
import { FollowUpsService } from './services/follow-ups.service';
import { SiteVisitsService } from './services/site-visits.service';
import { NegotiationsService } from './services/negotiations.service';
import { BookingsService } from './services/bookings.service';
import { CustomersService } from './services/customers.service';
import { CrmAnalyticsService } from './services/crm-analytics.service';

// Phase 3B services
import { ProjectsService } from './services/projects.service';
import { InventoryService } from './services/inventory.service';
import { ReservationsService } from './services/reservations.service';
import { InventoryAnalyticsService } from './services/inventory-analytics.service';

// Phase 3C services & publishers
import { AgreementsService } from './services/agreements.service';
import { CustomerDocumentsService } from './services/customer-documents.service';
import { RegistrationsService } from './services/registrations.service';
import { PossessionsService } from './services/possessions.service';
import { HandoverChecklistsService } from './services/handover-checklists.service';
import { LegalAnalyticsService } from './services/legal-analytics.service';
import { DocumentStorageService } from './services/document-storage.service';
import { LegalEventPublisher } from './services/legal-event.publisher';

// Controllers
import { LeadsController } from './controllers/leads.controller';
import { LeadAssignmentController } from './controllers/lead-assignment.controller';
import { FollowUpsController } from './controllers/follow-ups.controller';
import { SiteVisitsController } from './controllers/site-visits.controller';
import { NegotiationsController } from './controllers/negotiations.controller';
import { BookingsController } from './controllers/bookings.controller';
import { CustomersController } from './controllers/customers.controller';
import { CrmAnalyticsController } from './controllers/crm-analytics.controller';

// Phase 3B controllers
import { ProjectsController } from './controllers/projects.controller';
import { InventoryController } from './controllers/inventory.controller';
import { ReservationsController } from './controllers/reservations.controller';
import { InventoryAnalyticsController } from './controllers/inventory-analytics.controller';

// Phase 3C controllers
import { AgreementsController } from './controllers/agreements.controller';
import { CustomerDocumentsController } from './controllers/customer-documents.controller';
import { RegistrationsController } from './controllers/registrations.controller';
import { PossessionsController } from './controllers/possessions.controller';
import { LegalAnalyticsController } from './controllers/legal-analytics.controller';

// Background jobs
import { ReservationExpiryJob } from './jobs/reservation-expiry.job';
import { LegalWorkflowJob } from './jobs/legal-workflow.job';

import { AuthModule } from '../../core/auth/auth.module';

@Module({
    imports: [
        TypeOrmModule.forFeature([
            Lead,
            LeadNote,
            LeadAssignment,
            AssignmentTeam,
            TeamMember,
            FollowUp,
            SiteVisit,
            Negotiation,
            NegotiationHistory,
            Booking,
            Customer,
            Project,
            Tower,
            Floor,
            Unit,
            UnitReservation,
            Agreement,
            CustomerDocument,
            Registration,
            Possession,
            HandoverChecklist,
            PropertyOwner,
            LegalTimelineEvent,
        ]),
        AuthModule,
        FinanceModule,
        ConfigModule,
    ],
    controllers: [
        LeadsController,
        LeadAssignmentController,
        FollowUpsController,
        SiteVisitsController,
        NegotiationsController,
        BookingsController,
        CustomersController,
        CrmAnalyticsController,
        ProjectsController,
        InventoryController,
        ReservationsController,
        InventoryAnalyticsController,
        AgreementsController,
        CustomerDocumentsController,
        RegistrationsController,
        PossessionsController,
        LegalAnalyticsController,
    ],
    providers: [
        LeadsService,
        RoundRobinService,
        LeadAssignmentService,
        FollowUpsService,
        SiteVisitsService,
        NegotiationsService,
        BookingsService,
        CustomersService,
        CrmAnalyticsService,
        ProjectsService,
        InventoryService,
        ReservationsService,
        InventoryAnalyticsService,
        ReservationExpiryJob,
        // Phase 3C services
        AgreementsService,
        CustomerDocumentsService,
        RegistrationsService,
        PossessionsService,
        HandoverChecklistsService,
        LegalAnalyticsService,
        DocumentStorageService,
        LegalEventPublisher,
        LegalWorkflowJob,
        // Repositories
        LeadRepository,
        LeadNoteRepository,
        LeadAssignmentRepository,
        AssignmentTeamRepository,
        TeamMemberRepository,
        FollowUpRepository,
        SiteVisitRepository,
        NegotiationRepository,
        BookingRepository,
        CustomerRepository,
        ProjectRepository,
        UnitRepository,
        ReservationRepository,
        // Phase 3C Repositories
        AgreementRepository,
        CustomerDocumentRepository,
        RegistrationRepository,
        PossessionRepository,
        HandoverChecklistRepository,
        PropertyOwnerRepository,
        LegalTimelineEventRepository,
    ],
    exports: [
        LeadsService,
        RoundRobinService,
        LeadAssignmentService,
        FollowUpsService,
        SiteVisitsService,
        NegotiationsService,
        BookingsService,
        CustomersService,
        CrmAnalyticsService,
        ProjectsService,
        InventoryService,
        ReservationsService,
        AgreementsService,
        CustomerDocumentsService,
        RegistrationsService,
        PossessionsService,
        HandoverChecklistsService,
    ],
})
export class CrmModule {}
