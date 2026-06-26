import { Injectable, NotFoundException } from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import { ConstructionKpiSnapshotRepository } from '../repositories/construction-kpi-snapshot.repository';
import { ConstructionProjectMilestoneRepository } from '../repositories/construction-project-milestone.repository';
import { ProcurementOrderRepository } from '../repositories/procurement-order.repository';
import { MaterialConsumptionRepository } from '../repositories/material-consumption.repository';
import { ConstructionMaterialPriceRepository } from '../repositories/construction-material-price.repository';

import { ConstructionKpiSnapshot } from '../entities/construction-kpi-snapshot.entity';
import { ConstructionProjectMilestone } from '../entities/construction-project-milestone.entity';
import { ProcurementOrder } from '../entities/procurement-order.entity';
import { MaterialConsumption } from '../entities/material-consumption.entity';

import { MilestoneStatus } from '../enums/milestone-status.enum';
import { ProcurementStatus } from '../enums/procurement-status.enum';

@Injectable()
export class ConstructionAnalyticsService {
    constructor(
        private readonly kpiSnapshotRepo: ConstructionKpiSnapshotRepository,
        private readonly milestoneRepo: ConstructionProjectMilestoneRepository,
        private readonly poRepo: ProcurementOrderRepository,
        private readonly consumptionRepo: MaterialConsumptionRepository,
        private readonly materialPriceRepo: ConstructionMaterialPriceRepository,
        private readonly dataSource: DataSource,
    ) {}

    async getLatestDashboardKPIs(projectId: string): Promise<ConstructionKpiSnapshot | null> {
        return this.kpiSnapshotRepo.findLatestSnapshot(projectId);
    }

    async getKPIHistory(projectId: string, limit?: number): Promise<ConstructionKpiSnapshot[]> {
        return this.kpiSnapshotRepo.findHistory(projectId, limit || 30);
    }

    /**
     * Dynamic compiler that computes project Earned Value (EV), Planned Value (PV), Actual Cost (AC),
     * Schedule Performance Index (SPI), Cost Performance Index (CPI) and creates a new immutable snapshot.
     */
    async compileKPISnapshot(projectId: string, snapshotDateStr?: string, manager?: EntityManager): Promise<ConstructionKpiSnapshot> {
        const mgr = manager || this.dataSource.manager;
        const targetDate = snapshotDateStr || new Date().toISOString().split('T')[0];

        // 1. Fetch all milestones for this project
        const milestones = await mgr.find(ConstructionProjectMilestone, { where: { projectId } });
        if (milestones.length === 0) {
            // Return empty KPI snapshot if no milestones exist
            const emptyKpi = new ConstructionKpiSnapshot();
            emptyKpi.projectId = projectId;
            emptyKpi.snapshotDate = targetDate;
            emptyKpi.projectProgress = 0;
            emptyKpi.spi = 1.0;
            emptyKpi.cpi = 1.0;
            emptyKpi.delayedMilestonesCount = 0;
            emptyKpi.procurementSpend = 0;
            emptyKpi.materialConsumption = 0;
            emptyKpi.costVariance = 0;
            return mgr.save(ConstructionKpiSnapshot, emptyKpi);
        }

        // Calculate Project Progress based on root milestones (milestones with no parent)
        const rootMilestones = milestones.filter(m => !m.parentMilestoneId);
        let totalWeight = 0;
        let weightedProgressSum = 0;
        for (const rm of rootMilestones) {
            const weight = rm.progressWeight || 1.0;
            totalWeight += weight;
            weightedProgressSum += (rm.actualCompletionPercentage * weight);
        }
        const projectProgress = totalWeight > 0 ? parseFloat((weightedProgressSum / totalWeight).toFixed(2)) : 0;

        // 2. Count delayed milestones: status is DELAYED or (endDate < today and progress < 100)
        const today = new Date(targetDate);
        const delayedMilestonesCount = milestones.filter(m => {
            if (m.status === MilestoneStatus.DELAYED) return true;
            const end = new Date(m.endDate);
            return end < today && m.actualCompletionPercentage < 100 && m.status !== MilestoneStatus.COMPLETED;
        }).length;

        // 3. Calculate Procurement Spend: total PO amount for APPROVED, ORDERED, RECEIVED, ARCHIVED
        const validStatuses = [
            ProcurementStatus.APPROVED,
            ProcurementStatus.ORDERED,
            ProcurementStatus.RECEIVED,
            ProcurementStatus.ARCHIVED,
        ];
        const pos = await mgr.find(ProcurementOrder, { where: { projectId } });
        const procurementSpend = pos
            .filter(po => validStatuses.includes(po.status))
            .reduce((sum, po) => sum + po.totalAmount, 0);

        // 4. Calculate Material Consumption Value: sum(qtyConsumed * unitPrice)
        const consumptions = await mgr.find(MaterialConsumption, { where: { projectId } });
        let materialConsumptionValue = 0;
        for (const cons of consumptions) {
            // Find latest unit price for this material
            const price = await this.materialPriceRepo.findLatestPrice(cons.materialId, '00000000-0000-0000-0000-000000000000', cons.consumedAt); // fallback vendor
            const unitPrice = price !== null ? price : 1.0; // fallback default
            materialConsumptionValue += (cons.quantityConsumed * unitPrice);
        }

        // 5. EV (Earned Value) & PV (Planned Value) & AC (Actual Cost) calculations
        // EV = SUM( milestone.actualProgress / 100 * costEstimation )
        // PV = SUM( milestone.plannedProgress / 100 * costEstimation )
        let earnedValue = 0;
        let plannedValue = 0;
        for (const m of milestones) {
            const costEst = m.costEstimation || 0;
            earnedValue += (m.actualCompletionPercentage / 100) * costEst;
            plannedValue += (m.plannedCompletionPercentage / 100) * costEst;
        }

        // AC (Actual Cost) is represented by material consumption cost or procurement spend.
        // Let's use the maximum of procurementSpend or materialConsumptionValue as AC, or just procurementSpend.
        // Let's set AC = procurementSpend.
        const actualCost = procurementSpend;

        // SPI = EV / PV
        const spi = plannedValue > 0 ? parseFloat((earnedValue / plannedValue).toFixed(2)) : 1.0;

        // CPI = EV / AC
        const cpi = actualCost > 0 ? parseFloat((earnedValue / actualCost).toFixed(2)) : 1.0;

        // Cost Variance (CV) = EV - AC
        const costVariance = parseFloat((earnedValue - actualCost).toFixed(2));

        const snapshot = new ConstructionKpiSnapshot();
        snapshot.projectId = projectId;
        snapshot.snapshotDate = targetDate;
        snapshot.projectProgress = projectProgress;
        snapshot.spi = spi;
        snapshot.cpi = cpi;
        snapshot.delayedMilestonesCount = delayedMilestonesCount;
        snapshot.procurementSpend = parseFloat(procurementSpend.toFixed(2));
        snapshot.materialConsumption = parseFloat(materialConsumptionValue.toFixed(2));
        snapshot.costVariance = costVariance;

        return mgr.save(ConstructionKpiSnapshot, snapshot);
    }
}
