import { Injectable } from '@nestjs/common';
import { UnitRepository } from '../repositories/unit.repository';
import { ReservationRepository } from '../repositories/reservation.repository';
import { UnitStatus } from '../enums/unit-status.enum';
import { ReservationStatus } from '../enums/reservation-status.enum';

@Injectable()
export class InventoryAnalyticsService {
    constructor(
        private readonly unitRepo: UnitRepository,
        private readonly reservationRepo: ReservationRepository,
    ) {}

    async getMetrics(): Promise<{
        totalUnits: number;
        availableUnits: number;
        reservedUnits: number;
        bookedUnits: number;
        inventoryValue: number;
        occupancyPercentage: number;
        reservationConversionPercentage: number;
    }> {
        const units = await this.unitRepo.findAll();
        const reservations = await this.reservationRepo.findAll();

        const totalUnits = units.length;
        const availableUnits = units.filter((u) => u.status === UnitStatus.AVAILABLE).length;
        const reservedUnits = units.filter((u) => u.status === UnitStatus.RESERVED).length;
        const bookedUnits = units.filter((u) => u.status === UnitStatus.BOOKED).length;

        const inventoryValue = units.reduce((sum, u) => sum + Number(u.basePrice || 0), 0);
        const occupancyPercentage = totalUnits > 0 ? (bookedUnits / totalUnits) * 100 : 0;

        const totalRes = reservations.length;
        const convertedRes = reservations.filter(
            (r) => r.status === ReservationStatus.CONVERTED_TO_BOOKING
        ).length;
        const reservationConversionPercentage = totalRes > 0 ? (convertedRes / totalRes) * 100 : 0;

        return {
            totalUnits,
            availableUnits,
            reservedUnits,
            bookedUnits,
            inventoryValue,
            occupancyPercentage,
            reservationConversionPercentage,
        };
    }
}
