import { Controller, Post, Get, Body, Param, Query, Req, UseGuards, HttpStatus } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { Request } from 'express';
import { ReservationsService } from '../services/reservations.service';
import { CreateReservationDto } from '../dto/create-reservation.dto';
import { ReservationSearchDto } from '../dto/reservation-search.dto';
import { UnitReservation } from '../entities/unit-reservation.entity';
import { JwtAuthGuard } from '../../../core/auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '../../../core/auth/guards/permissions.guard';
import { Permissions } from '../../../core/auth/decorators/permissions.decorator';

@ApiTags('Reservations')
@Controller({ path: 'reservations', version: '1' })
@UseGuards(JwtAuthGuard, PermissionsGuard)
@ApiBearerAuth()
export class ReservationsController {
    constructor(private readonly reservationsService: ReservationsService) {}

    @Post()
    @Permissions('reservations:create')
    @ApiOperation({
        summary: 'Create Reservation',
        description: 'Requires reservations:create permission. Locks unit to RESERVED.'
    })
    @ApiResponse({ status: HttpStatus.CREATED, description: 'Reservation created.' })
    async create(@Body() dto: CreateReservationDto, @Req() req: Request): Promise<UnitReservation> {
        const userId = (req.user as any)?.sub;
        return this.reservationsService.createReservation(dto, userId);
    }

    @Get()
    @Permissions('reservations:read')
    @ApiOperation({
        summary: 'Search Reservations',
        description: 'Requires reservations:read permission'
    })
    @ApiResponse({ status: HttpStatus.OK, description: 'Reservation list retrieved.' })
    async search(@Query() filters: ReservationSearchDto): Promise<{ items: UnitReservation[]; total: number }> {
        return this.reservationsService.searchReservations(filters);
    }

    @Post(':id/confirm')
    @Permissions('reservations:update')
    @ApiOperation({
        summary: 'Confirm Reservation',
        description: 'Requires reservations:update permission.'
    })
    @ApiResponse({ status: HttpStatus.OK, description: 'Reservation confirmed.' })
    async confirm(@Param('id') id: string, @Req() req: Request): Promise<UnitReservation> {
        const userId = (req.user as any)?.sub;
        return this.reservationsService.confirmReservation(id, userId);
    }

    @Post(':id/cancel')
    @Permissions('reservations:update')
    @ApiOperation({
        summary: 'Cancel Reservation',
        description: 'Requires reservations:update permission. Releases unit back to AVAILABLE.'
    })
    @ApiResponse({ status: HttpStatus.OK, description: 'Reservation cancelled.' })
    async cancel(@Param('id') id: string, @Req() req: Request): Promise<UnitReservation> {
        const userId = (req.user as any)?.sub;
        return this.reservationsService.cancelReservation(id, userId);
    }
}
