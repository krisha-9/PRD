import { Injectable, NotFoundException, BadRequestException, ForbiddenException } from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import { v4 as uuidv4 } from 'uuid';
import { ProcurementOrderRepository } from '../repositories/procurement-order.repository';
import { ProcurementOrderItemRepository } from '../repositories/procurement-order-item.repository';
import { ProcurementReceiptRepository } from '../repositories/procurement-receipt.repository';
import { ProcurementReceiptItemRepository } from '../repositories/procurement-receipt-item.repository';
import { ProcurementApprovalRuleRepository } from '../repositories/procurement-approval-rule.repository';
import { ConstructionMaterialPriceRepository } from '../repositories/construction-material-price.repository';
import { ConstructionEventPublisher } from './construction-event.publisher';
import { AuditEventRepository } from '../../../core/auth/repositories/audit-event.repository';

import { ProcurementOrder } from '../entities/procurement-order.entity';
import { ProcurementOrderItem } from '../entities/procurement-order-item.entity';
import { ProcurementReceipt } from '../entities/procurement-receipt.entity';
import { ProcurementReceiptItem } from '../entities/procurement-receipt-item.entity';
import { AuditEvent } from '../../../core/auth/entities/audit-event.entity';

import { CreateProcurementOrderDto, ProcurementOrderItemDto } from '../dto/create-procurement-order.dto';
import { RecordReceiptDto } from '../dto/record-receipt.dto';
import { ProcurementStatus } from '../enums/procurement-status.enum';
import { AuditEventType } from '../../../core/auth/enums/audit-event-type.enum';

@Injectable()
export class ProcurementService {
    constructor(
        private readonly poRepo: ProcurementOrderRepository,
        private readonly poItemRepo: ProcurementOrderItemRepository,
        private readonly receiptRepo: ProcurementReceiptRepository,
        private readonly receiptItemRepo: ProcurementReceiptItemRepository,
        private readonly ruleRepo: ProcurementApprovalRuleRepository,
        private readonly materialPriceRepo: ConstructionMaterialPriceRepository,
        private readonly auditEventRepo: AuditEventRepository,
        private readonly dataSource: DataSource,
        private readonly eventPublisher: ConstructionEventPublisher,
    ) {}

    private async logAuditEvent(
        manager: EntityManager,
        action: string,
        entityType: string,
        entityId: string,
        projectId: string,
        userId?: string,
        correlationId?: string,
        metadata?: any
    ) {
        const auditEvent = new AuditEvent();
        auditEvent.eventType = AuditEventType.CRM_EVENT;
        auditEvent.module = 'CONSTRUCTION';
        auditEvent.action = action;
        auditEvent.entityType = entityType;
        auditEvent.entityId = entityId;
        auditEvent.userId = userId;
        auditEvent.correlationId = correlationId || uuidv4();
        auditEvent.metadata = {
            projectId,
            ...metadata,
            timestamp: new Date().toISOString(),
        };
        await manager.save(AuditEvent, auditEvent);
    }

    async createProcurementOrder(dto: CreateProcurementOrderDto, userId?: string, correlationId?: string): Promise<ProcurementOrder> {
        const queryRunner = this.dataSource.createQueryRunner();
        await queryRunner.connect();
        await queryRunner.startTransaction();
        const corrId = correlationId || uuidv4();

        try {
            // Generate PO Number
            const year = new Date().getFullYear();
            const count = await queryRunner.manager.count(ProcurementOrder);
            const orderNumber = `PO-${year}-${(count + 1).toString().padStart(6, '0')}`;

            let totalAmount = 0;
            const itemsToSave: ProcurementOrderItem[] = [];

            for (const itemDto of dto.items) {
                const item = new ProcurementOrderItem();
                item.materialId = itemDto.materialId;
                item.quantity = itemDto.quantity;
                // Snapshot price to preserve historical pricing
                item.unitPrice = itemDto.unitPrice;
                item.totalPrice = parseFloat((itemDto.quantity * itemDto.unitPrice).toFixed(2));
                totalAmount += item.totalPrice;
                itemsToSave.push(item);
            }

            const po = new ProcurementOrder();
            po.projectId = dto.projectId;
            po.vendorId = dto.vendorId;
            po.vendorName = dto.vendorName;
            po.vendorGST = dto.vendorGST || null;
            po.vendorAddress = dto.vendorAddress || null;
            po.vendorContact = dto.vendorContact || null;
            po.orderNumber = orderNumber;
            po.status = ProcurementStatus.DRAFT;
            po.totalAmount = parseFloat(totalAmount.toFixed(2));
            po.orderVersion = 1;
            po.parentOrderId = null;
            po.remarks = dto.remarks || null;
            po.createdBy = userId;

            const savedPO = await queryRunner.manager.save(ProcurementOrder, po);

            for (const item of itemsToSave) {
                item.orderId = savedPO.id;
                await queryRunner.manager.save(ProcurementOrderItem, item);
            }

            await this.logAuditEvent(queryRunner.manager, 'PO_CREATED', 'ProcurementOrder', savedPO.id, savedPO.projectId, userId, corrId);

            this.eventPublisher.publish({
                eventId: uuidv4(),
                correlationId: corrId,
                entityType: 'ProcurementOrder',
                entityId: savedPO.id,
                projectId: savedPO.projectId,
                userId,
                eventName: 'ProcurementOrderCreatedEvent',
                metadata: {
                    orderNumber: savedPO.orderNumber,
                    totalAmount: savedPO.totalAmount,
                },
            });

            await queryRunner.commitTransaction();
            return savedPO;
        } catch (err) {
            await queryRunner.rollbackTransaction();
            throw err;
        } finally {
            await queryRunner.release();
        }
    }

    async updateProcurementOrder(id: string, dto: Partial<CreateProcurementOrderDto>, userId?: string, correlationId?: string): Promise<ProcurementOrder> {
        const queryRunner = this.dataSource.createQueryRunner();
        await queryRunner.connect();
        await queryRunner.startTransaction();
        const corrId = correlationId || uuidv4();

        try {
            const po = await queryRunner.manager.findOne(ProcurementOrder, { where: { id } });
            if (!po) {
                throw new NotFoundException(`Procurement Order with ID ${id} not found`);
            }

            if (po.status === ProcurementStatus.ARCHIVED || po.status === ProcurementStatus.CANCELLED) {
                throw new BadRequestException(`Cannot update procurement order in ${po.status} status`);
            }

            if (po.status === ProcurementStatus.APPROVED || po.status === ProcurementStatus.ORDERED || po.status === ProcurementStatus.RECEIVED) {
                // Versioning required: Approved/ordered POs should never be edited in-place
                const rootId = po.parentOrderId || po.id;
                const oldNumber = po.orderNumber;

                // Archive the old version
                po.orderNumber = `${oldNumber}-V${po.orderVersion}`;
                po.status = ProcurementStatus.ARCHIVED;
                po.updatedBy = userId;
                await queryRunner.manager.save(ProcurementOrder, po);

                await this.logAuditEvent(queryRunner.manager, 'PO_ARCHIVED', 'ProcurementOrder', po.id, po.projectId, userId, corrId, { originalNumber: oldNumber });

                // Create new version in DRAFT
                const newPo = new ProcurementOrder();
                newPo.projectId = po.projectId;
                newPo.vendorId = dto.vendorId !== undefined ? dto.vendorId : po.vendorId;
                newPo.vendorName = dto.vendorName !== undefined ? dto.vendorName : po.vendorName;
                newPo.vendorGST = dto.vendorGST !== undefined ? dto.vendorGST : po.vendorGST;
                newPo.vendorAddress = dto.vendorAddress !== undefined ? dto.vendorAddress : po.vendorAddress;
                newPo.vendorContact = dto.vendorContact !== undefined ? dto.vendorContact : po.vendorContact;
                newPo.orderNumber = oldNumber; // Retain original order number
                newPo.status = ProcurementStatus.DRAFT;
                newPo.orderVersion = po.orderVersion + 1;
                newPo.parentOrderId = rootId;
                newPo.remarks = dto.remarks !== undefined ? dto.remarks : po.remarks;
                newPo.createdBy = userId;

                // Determine line items
                let finalItemsDto: ProcurementOrderItemDto[] = [];
                if (dto.items) {
                    finalItemsDto = dto.items;
                } else {
                    const existingItems = await queryRunner.manager.find(ProcurementOrderItem, { where: { orderId: id } });
                    finalItemsDto = existingItems.map(item => ({
                        materialId: item.materialId,
                        quantity: item.quantity,
                        unitPrice: item.unitPrice,
                    }));
                }

                let totalAmount = 0;
                const itemsToSave: ProcurementOrderItem[] = [];
                for (const itemDto of finalItemsDto) {
                    const item = new ProcurementOrderItem();
                    item.materialId = itemDto.materialId;
                    item.quantity = itemDto.quantity;
                    item.unitPrice = itemDto.unitPrice;
                    item.totalPrice = parseFloat((itemDto.quantity * itemDto.unitPrice).toFixed(2));
                    totalAmount += item.totalPrice;
                    itemsToSave.push(item);
                }

                newPo.totalAmount = parseFloat(totalAmount.toFixed(2));
                const savedNewPO = await queryRunner.manager.save(ProcurementOrder, newPo);

                for (const item of itemsToSave) {
                    item.orderId = savedNewPO.id;
                    await queryRunner.manager.save(ProcurementOrderItem, item);
                }

                await this.logAuditEvent(queryRunner.manager, 'PO_VERSION_CREATED', 'ProcurementOrder', savedNewPO.id, savedNewPO.projectId, userId, corrId, { parentOrderId: rootId });

                this.eventPublisher.publish({
                    eventId: uuidv4(),
                    correlationId: corrId,
                    entityType: 'ProcurementOrder',
                    entityId: savedNewPO.id,
                    projectId: savedNewPO.projectId,
                    userId,
                    eventName: 'ProcurementOrderVersionCreatedEvent',
                    metadata: {
                        orderNumber: savedNewPO.orderNumber,
                        version: savedNewPO.orderVersion,
                    },
                });

                await queryRunner.commitTransaction();
                return savedNewPO;
            } else {
                // In-place edit for DRAFT or REJECTED or PENDING_APPROVAL
                if (dto.vendorId !== undefined) po.vendorId = dto.vendorId;
                if (dto.vendorName !== undefined) po.vendorName = dto.vendorName;
                if (dto.vendorGST !== undefined) po.vendorGST = dto.vendorGST;
                if (dto.vendorAddress !== undefined) po.vendorAddress = dto.vendorAddress;
                if (dto.vendorContact !== undefined) po.vendorContact = dto.vendorContact;
                if (dto.remarks !== undefined) po.remarks = dto.remarks;
                po.updatedBy = userId;

                if (dto.items) {
                    // Remove old items
                    await queryRunner.manager.delete(ProcurementOrderItem, { orderId: id });
                    let totalAmount = 0;
                    for (const itemDto of dto.items) {
                        const item = new ProcurementOrderItem();
                        item.orderId = id;
                        item.materialId = itemDto.materialId;
                        item.quantity = itemDto.quantity;
                        item.unitPrice = itemDto.unitPrice;
                        item.totalPrice = parseFloat((itemDto.quantity * itemDto.unitPrice).toFixed(2));
                        totalAmount += item.totalPrice;
                        await queryRunner.manager.save(ProcurementOrderItem, item);
                    }
                    po.totalAmount = parseFloat(totalAmount.toFixed(2));
                }

                const saved = await queryRunner.manager.save(ProcurementOrder, po);

                await this.logAuditEvent(queryRunner.manager, 'PO_UPDATED', 'ProcurementOrder', saved.id, saved.projectId, userId, corrId);

                await queryRunner.commitTransaction();
                return saved;
            }
        } catch (err) {
            await queryRunner.rollbackTransaction();
            throw err;
        } finally {
            await queryRunner.release();
        }
    }

    async submitForApproval(id: string, userId?: string, correlationId?: string): Promise<ProcurementOrder> {
        const queryRunner = this.dataSource.createQueryRunner();
        await queryRunner.connect();
        await queryRunner.startTransaction();
        const corrId = correlationId || uuidv4();

        try {
            const po = await queryRunner.manager.findOne(ProcurementOrder, { where: { id } });
            if (!po) {
                throw new NotFoundException(`Procurement Order with ID ${id} not found`);
            }

            if (po.status !== ProcurementStatus.DRAFT && po.status !== ProcurementStatus.REJECTED) {
                throw new BadRequestException('Only DRAFT or REJECTED orders can be submitted for approval');
            }

            po.status = ProcurementStatus.PENDING_APPROVAL;
            po.updatedBy = userId;
            const saved = await queryRunner.manager.save(ProcurementOrder, po);

            await this.logAuditEvent(queryRunner.manager, 'PO_SUBMITTED_FOR_APPROVAL', 'ProcurementOrder', saved.id, saved.projectId, userId, corrId);

            await queryRunner.commitTransaction();
            return saved;
        } catch (err) {
            await queryRunner.rollbackTransaction();
            throw err;
        } finally {
            await queryRunner.release();
        }
    }

    async approveProcurementOrder(id: string, userRoles: string[], userId: string, correlationId?: string): Promise<ProcurementOrder> {
        const queryRunner = this.dataSource.createQueryRunner();
        await queryRunner.connect();
        await queryRunner.startTransaction();
        const corrId = correlationId || uuidv4();

        try {
            const po = await queryRunner.manager.findOne(ProcurementOrder, { where: { id } });
            if (!po) {
                throw new NotFoundException(`Procurement Order with ID ${id} not found`);
            }

            if (po.status !== ProcurementStatus.PENDING_APPROVAL) {
                throw new BadRequestException('Procurement order is not pending approval');
            }

            // Dynamic approval matrix verification
            const rules = await this.ruleRepo.findRuleForAmount(po.totalAmount);
            if (rules.length > 0) {
                const userHasRequiredRole = rules.some(rule => userRoles.includes(rule.requiredRole));
                if (!userHasRequiredRole) {
                    throw new ForbiddenException(`Insufficent permissions: approving this PO amount of ${po.totalAmount} requires one of: ${rules.map(r => r.requiredRole).join(', ')}`);
                }
            } else {
                // If no rules matching amount are defined, fallback to ADMIN role or deny
                if (!userRoles.includes('ADMIN')) {
                    throw new ForbiddenException('No active approval rule found for this amount; only ADMIN can approve.');
                }
            }

            po.status = ProcurementStatus.APPROVED;
            po.approvedBy = userId;
            po.approvedAt = new Date();
            po.updatedBy = userId;

            const saved = await queryRunner.manager.save(ProcurementOrder, po);

            await this.logAuditEvent(queryRunner.manager, 'PO_APPROVED', 'ProcurementOrder', saved.id, saved.projectId, userId, corrId);

            this.eventPublisher.publish({
                eventId: uuidv4(),
                correlationId: corrId,
                entityType: 'ProcurementOrder',
                entityId: saved.id,
                projectId: saved.projectId,
                userId,
                eventName: 'ProcurementOrderApprovedEvent',
                metadata: {
                    orderNumber: saved.orderNumber,
                },
            });

            await queryRunner.commitTransaction();
            return saved;
        } catch (err) {
            await queryRunner.rollbackTransaction();
            throw err;
        } finally {
            await queryRunner.release();
        }
    }

    async rejectProcurementOrder(id: string, remarks: string, userId: string, correlationId?: string): Promise<ProcurementOrder> {
        const queryRunner = this.dataSource.createQueryRunner();
        await queryRunner.connect();
        await queryRunner.startTransaction();
        const corrId = correlationId || uuidv4();

        try {
            const po = await queryRunner.manager.findOne(ProcurementOrder, { where: { id } });
            if (!po) {
                throw new NotFoundException(`Procurement Order with ID ${id} not found`);
            }

            if (po.status !== ProcurementStatus.PENDING_APPROVAL) {
                throw new BadRequestException('Procurement order is not pending approval');
            }

            po.status = ProcurementStatus.REJECTED;
            po.rejectedBy = userId;
            po.rejectedAt = new Date();
            po.approvalRemarks = remarks;
            po.updatedBy = userId;

            const saved = await queryRunner.manager.save(ProcurementOrder, po);

            await this.logAuditEvent(queryRunner.manager, 'PO_REJECTED', 'ProcurementOrder', saved.id, saved.projectId, userId, corrId, { remarks });

            await queryRunner.commitTransaction();
            return saved;
        } catch (err) {
            await queryRunner.rollbackTransaction();
            throw err;
        } finally {
            await queryRunner.release();
        }
    }

    async placeOrder(id: string, userId?: string, correlationId?: string): Promise<ProcurementOrder> {
        const queryRunner = this.dataSource.createQueryRunner();
        await queryRunner.connect();
        await queryRunner.startTransaction();
        const corrId = correlationId || uuidv4();

        try {
            const po = await queryRunner.manager.findOne(ProcurementOrder, { where: { id } });
            if (!po) {
                throw new NotFoundException(`Procurement Order with ID ${id} not found`);
            }

            if (po.status !== ProcurementStatus.APPROVED) {
                throw new BadRequestException('Only APPROVED orders can be placed (transitioned to ORDERED)');
            }

            po.status = ProcurementStatus.ORDERED;
            po.updatedBy = userId;
            const saved = await queryRunner.manager.save(ProcurementOrder, po);

            await this.logAuditEvent(queryRunner.manager, 'PO_ORDERED', 'ProcurementOrder', saved.id, saved.projectId, userId, corrId);

            await queryRunner.commitTransaction();
            return saved;
        } catch (err) {
            await queryRunner.rollbackTransaction();
            throw err;
        } finally {
            await queryRunner.release();
        }
    }

    async recordReceipt(orderId: string, dto: RecordReceiptDto, userId: string, correlationId?: string): Promise<ProcurementReceipt> {
        const queryRunner = this.dataSource.createQueryRunner();
        await queryRunner.connect();
        await queryRunner.startTransaction();
        const corrId = correlationId || uuidv4();

        try {
            const po = await queryRunner.manager.findOne(ProcurementOrder, { where: { id: orderId } });
            if (!po) {
                throw new NotFoundException(`Procurement Order with ID ${orderId} not found`);
            }

            if (po.status !== ProcurementStatus.ORDERED) {
                throw new BadRequestException('Receipts can only be recorded against ORDERED procurement orders');
            }

            // Get already received quantities for this PO to prevent cumulative over-delivery
            const pastReconciliations = await this.receiptItemRepo.getReceivedQuantitiesForPO(orderId);
            const receivedMap = new Map<string, { totalReceived: number; totalRejected: number }>();
            for (const rec of pastReconciliations) {
                receivedMap.set(rec.orderItemId, { totalReceived: rec.totalReceived, totalRejected: rec.totalRejected });
            }

            // Load PO items
            const poItems = await queryRunner.manager.find(ProcurementOrderItem, { where: { orderId } });
            const poItemMap = new Map<string, ProcurementOrderItem>();
            for (const item of poItems) {
                poItemMap.set(item.id, item);
            }

            const receipt = new ProcurementReceipt();
            receipt.orderId = orderId;
            receipt.receivedBy = userId;
            receipt.receivedDate = new Date(dto.receivedDate);
            receipt.remarks = dto.remarks || null;

            const savedReceipt = await queryRunner.manager.save(ProcurementReceipt, receipt);

            for (const receiptItemDto of dto.items) {
                const poItem = poItemMap.get(receiptItemDto.orderItemId);
                if (!poItem) {
                    throw new NotFoundException(`PO line item with ID ${receiptItemDto.orderItemId} not found`);
                }

                // Check over-delivery constraints
                const past = receivedMap.get(receiptItemDto.orderItemId) || { totalReceived: 0, totalRejected: 0 };
                const cumulativeReceived = past.totalReceived + receiptItemDto.receivedQuantity;
                const cumulativeTotal = cumulativeReceived + past.totalRejected + receiptItemDto.rejectedQuantity;

                if (cumulativeReceived > poItem.quantity) {
                    throw new BadRequestException(`Over-delivery rejected: total received quantity ${cumulativeReceived} exceeds ordered quantity ${poItem.quantity} for material ${poItem.materialId}`);
                }

                if (cumulativeTotal > poItem.quantity) {
                    throw new BadRequestException(`Over-delivery rejected: total received + rejected quantity ${cumulativeTotal} exceeds ordered quantity ${poItem.quantity} for material ${poItem.materialId}`);
                }

                const receiptItem = new ProcurementReceiptItem();
                receiptItem.receiptId = savedReceipt.id;
                receiptItem.orderItemId = receiptItemDto.orderItemId;
                receiptItem.materialId = receiptItemDto.materialId;
                receiptItem.orderedQuantity = poItem.quantity;
                receiptItem.receivedQuantity = receiptItemDto.receivedQuantity;
                receiptItem.rejectedQuantity = receiptItemDto.rejectedQuantity;
                receiptItem.remarks = receiptItemDto.remarks || null;

                await queryRunner.manager.save(ProcurementReceiptItem, receiptItem);
            }

            // Check if PO is now fully received
            const updatedPastReconciliations = await this.receiptItemRepo.getReceivedQuantitiesForPO(orderId);
            let allFullyReceived = true;
            for (const poItem of poItems) {
                const reconciliation = updatedPastReconciliations.find(r => r.orderItemId === poItem.id);
                const totalReceived = reconciliation ? reconciliation.totalReceived : 0;
                if (totalReceived < poItem.quantity) {
                    allFullyReceived = false;
                    break;
                }
            }

            if (allFullyReceived) {
                po.status = ProcurementStatus.RECEIVED;
                await queryRunner.manager.save(ProcurementOrder, po);
            }

            await this.logAuditEvent(queryRunner.manager, 'PO_RECEIPT_RECORDED', 'ProcurementReceipt', savedReceipt.id, po.projectId, userId, corrId);

            this.eventPublisher.publish({
                eventId: uuidv4(),
                correlationId: corrId,
                entityType: 'ProcurementReceipt',
                entityId: savedReceipt.id,
                projectId: po.projectId,
                userId,
                eventName: 'ProcurementReceiptRecordedEvent',
                metadata: {
                    orderId,
                    fullyReceived: allFullyReceived,
                },
            });

            await queryRunner.commitTransaction();
            return savedReceipt;
        } catch (err) {
            await queryRunner.rollbackTransaction();
            throw err;
        } finally {
            await queryRunner.release();
        }
    }

    // --- FUTURE AI HOOKS (Interfaces/Stubs leaving extension hooks without requiring logic) ---

    /**
     * AI Schedule Delay Prediction Hook.
     * Integrates with ML pipelines to predict delay probabilities.
     */
    async predictScheduleDelay(projectId: string, milestoneId: string): Promise<{ delayRisk: 'LOW' | 'MEDIUM' | 'HIGH'; confidence: number; predictedDays: number }> {
        // Leave hook for future python ML API endpoint integration (e.g. FastAPI serving XGBoost)
        // Currently returns dummy structured payload
        return {
            delayRisk: 'LOW',
            confidence: 0.95,
            predictedDays: 0,
        };
    }

    /**
     * AI Material Demand Forecasting Hook.
     * Predicts demand surges based on historical milestones work.
     */
    async forecastMaterialDemand(projectId: string, materialId: string): Promise<{ forecastedQuantity: number; supplyShortageRisk: boolean }> {
        // Integration point with supply chain analytics engine
        return {
            forecastedQuantity: 1000,
            supplyShortageRisk: false,
        };
    }

    /**
     * AI Vendor Performance Scoring Hook.
     * Evaluates speed of deliveries, item rejection percentages, and pricing anomalies.
     */
    async scoreVendorPerformance(vendorId: string): Promise<{ overallScore: number; qualityRating: number; leadTimeScore: number }> {
        // Runs scoring logic based on PO receipts vs actual timelines
        return {
            overallScore: 92.5,
            qualityRating: 4.8,
            leadTimeScore: 90.0,
        };
    }

    /**
     * AI Cost Overrun Prediction Hook.
     * Evaluates variance between planned BOQ estimates and actual procurement costs.
     */
    async predictCostOverrun(projectId: string): Promise<{ overrunProbability: number; forecastedVariance: number }> {
        // Runs project estimation predictions
        return {
            overrunProbability: 0.12,
            forecastedVariance: 50000,
        };
    }

    /**
     * AI Progress Image Analysis (Computer Vision) Hook.
     * Uses ResNet/YOLO to analyze captured progress photos and verify completion.
     */
    async analyzeProgressImage(photoId: string): Promise<{ verifiedCompletionPercentage: number; objectsDetected: string[] }> {
        // Hook for S3 image parsing via AWS Rekognition or local PyTorch worker
        return {
            verifiedCompletionPercentage: 75.0,
            objectsDetected: ['Reinforcement Steel', 'Concrete Slab', 'Formwork'],
        };
    }

    /**
     * AI Automatic BOQ Variance Detection Hook.
     * Scans invoice PDFs/receipts via OCR and compares with standard BOQ.
     */
    async detectBOQVariance(projectId: string): Promise<{ variancesDetected: boolean; varianceSummary: string[] }> {
        // Integrates Textract / Tesseract OCR extraction with BOQ ledger
        return {
            variancesDetected: false,
            varianceSummary: [],
        };
    }
}
