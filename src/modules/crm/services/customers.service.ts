import { Injectable, NotFoundException, BadRequestException, OnModuleInit } from '@nestjs/common';
import { EntityManager } from 'typeorm';
import { CustomerRepository } from '../repositories/customer.repository';
import { LeadRepository } from '../repositories/lead.repository';
import { BookingRepository } from '../repositories/booking.repository';
import { AuditEventRepository } from '../../../core/auth/repositories/audit-event.repository';
import { AuditEvent } from '../../../core/auth/entities/audit-event.entity';
import { AuditEventType } from '../../../core/auth/enums/audit-event-type.enum';
import { Customer } from '../entities/customer.entity';
import { CustomerStatus } from '../enums/customer-status.enum';
import { CustomerSearchDto } from '../dto/customer-search.dto';
import { Lead } from '../entities/lead.entity';
import { Booking } from '../entities/booking.entity';

@Injectable()
export class CustomersService implements OnModuleInit {
    constructor(
        private readonly customerRepo: CustomerRepository,
        private readonly leadRepo: LeadRepository,
        private readonly bookingRepo: BookingRepository,
        private readonly auditEventRepo: AuditEventRepository,
    ) {}

    async onModuleInit() {
        try {
            await this.customerRepo.getQueryBuilder('customer').connection.query(
                `CREATE SEQUENCE IF NOT EXISTS customer_code_seq START WITH 1 INCREMENT BY 1;`
            );
        } catch (err) {
            // Ignore error if sequence exists or fails
        }
    }

    private async generateCustomerCode(manager?: EntityManager): Promise<string> {
        const connection = manager ? manager.connection : this.customerRepo.getQueryBuilder('customer').connection;
        const result = await connection.query(
            `SELECT nextval('customer_code_seq') as val;`
        );
        const nextVal = parseInt(result[0].val, 10);
        const year = new Date().getFullYear();
        return `CUS-${year}-${nextVal.toString().padStart(6, '0')}`;
    }

    async createCustomer(
        leadId: string,
        bookingId: string,
        createdByUserId?: string,
        manager?: EntityManager,
        correlationId?: string
    ): Promise<Customer> {
        // Check if customer already exists for this lead or booking
        const existingLead = manager
            ? await manager.findOne(Customer, { where: { leadId } })
            : await this.customerRepo.findByLead(leadId);
        if (existingLead) {
            return existingLead;
        }

        const existingBooking = manager
            ? await manager.findOne(Customer, { where: { bookingId } })
            : await this.customerRepo.findByBooking(bookingId);
        if (existingBooking) {
            return existingBooking;
        }

        const lead = manager
            ? await manager.findOne(Lead, { where: { id: leadId } })
            : await this.leadRepo.findById(leadId);
        if (!lead) {
            throw new NotFoundException(`Lead with ID ${leadId} not found`);
        }

        const booking = manager
            ? await manager.findOne(Booking, { where: { id: bookingId } })
            : await this.bookingRepo.findById(bookingId);
        if (!booking) {
            throw new NotFoundException(`Booking with ID ${bookingId} not found`);
        }

        const customer = new Customer();
        customer.leadId = leadId;
        customer.bookingId = bookingId;
        customer.customerCode = await this.generateCustomerCode(manager);
        customer.firstName = lead.firstName;
        customer.lastName = lead.lastName;
        customer.email = lead.email;
        customer.phone = lead.phone;
        customer.customerSince = new Date();
        customer.convertedAt = new Date();
        customer.status = CustomerStatus.ACTIVE;

        const saved = manager
            ? await manager.save(customer)
            : await this.customerRepo.save(customer);

        await this.logCrmEvent(
            createdByUserId,
            'CUSTOMER_CREATED',
            saved.id,
            saved.leadId,
            saved.bookingId,
            manager,
            correlationId
        );

        return saved;
    }

    async findCustomer(id: string): Promise<Customer> {
        const customer = await this.customerRepo.findById(id);
        if (!customer) {
            throw new NotFoundException(`Customer with ID ${id} not found`);
        }
        return customer;
    }

    async searchCustomers(filters: CustomerSearchDto): Promise<{ items: Customer[]; total: number }> {
        return this.customerRepo.paginate(filters);
    }

    private async logCrmEvent(
        userId: string | undefined,
        action: string,
        customerId: string,
        leadId: string,
        bookingId: string,
        manager?: EntityManager,
        correlationId?: string
    ) {
        try {
            const auditEvent = {
                eventType: AuditEventType.CRM_EVENT,
                module: 'CRM',
                action,
                entityType: 'Customer',
                entityId: customerId,
                metadata: {
                    customerId,
                    leadId,
                    bookingId,
                    userId,
                    timestamp: new Date().toISOString(),
                },
                userId,
                correlationId,
            };
            if (manager) {
                await manager.save(AuditEvent, auditEvent);
            } else {
                await this.auditEventRepo.save(auditEvent as any);
            }
        } catch (err) {
            // Absorb errors silently
        }
    }
}
