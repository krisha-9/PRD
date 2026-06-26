import { Controller, Post, Get, Patch, Body, Param, Query, Req, UseGuards, HttpStatus } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';
import { Request } from 'express';
import { BookingsService } from '../services/bookings.service';
import { CreateBookingDto } from '../dto/create-booking.dto';
import { UpdateBookingDto } from '../dto/update-booking.dto';
import { BookingSearchDto } from '../dto/booking-search.dto';
import { Booking } from '../entities/booking.entity';
import { BookingStatus } from '../enums/booking-status.enum';
import { JwtAuthGuard } from '../../../core/auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '../../../core/auth/guards/permissions.guard';
import { Permissions } from '../../../core/auth/decorators/permissions.decorator';

@ApiTags('Bookings')
@Controller({ path: 'bookings', version: '1' })
@UseGuards(JwtAuthGuard, PermissionsGuard)
@ApiBearerAuth()
export class BookingsController {
    constructor(private readonly bookingsService: BookingsService) {}

    @Post()
    @Permissions('bookings:create')
    @ApiOperation({
        summary: 'Create Booking',
        description: 'Requires bookings:create permission'
    })
    @ApiResponse({ status: HttpStatus.CREATED, description: 'Booking created.' })
    async create(@Body() dto: CreateBookingDto, @Req() req: Request): Promise<Booking> {
        const userId = (req.user as any)?.sub;
        return this.bookingsService.createBooking(dto, userId);
    }

    @Get()
    @Permissions('bookings:read')
    @ApiOperation({
        summary: 'Search Bookings',
        description: 'Requires bookings:read permission'
    })
    @ApiQuery({ name: 'leadId', required: false })
    @ApiQuery({ name: 'bookingStatus', enum: BookingStatus, required: false })
    @ApiQuery({ name: 'projectId', required: false })
    @ApiQuery({ name: 'unitId', required: false })
    @ApiQuery({ name: 'page', required: false })
    @ApiQuery({ name: 'limit', required: false })
    @ApiResponse({ status: HttpStatus.OK, description: 'Search results returned.' })
    async search(@Query() filters: BookingSearchDto): Promise<{ items: Booking[]; total: number }> {
        return this.bookingsService.searchBookings(filters);
    }

    @Get(':id')
    @Permissions('bookings:read')
    @ApiOperation({
        summary: 'Get Booking Details',
        description: 'Requires bookings:read permission'
    })
    @ApiResponse({ status: HttpStatus.OK, description: 'Booking retrieved.' })
    @ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Booking not found.' })
    async getOne(@Param('id') id: string): Promise<Booking> {
        return this.bookingsService.getBooking(id);
    }

    @Patch(':id')
    @Permissions('bookings:update')
    @ApiOperation({
        summary: 'Update Booking',
        description: 'Requires bookings:update permission'
    })
    @ApiResponse({ status: HttpStatus.OK, description: 'Booking updated.' })
    @ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Booking not found.' })
    async update(
        @Param('id') id: string,
        @Body() dto: UpdateBookingDto,
        @Req() req: Request
    ): Promise<Booking> {
        const userId = (req.user as any)?.sub;
        return this.bookingsService.updateBooking(id, dto, userId);
    }

    @Post(':id/confirm')
    @Permissions('bookings:confirm')
    @ApiOperation({
        summary: 'Confirm Booking',
        description: 'Requires bookings:confirm permission. Triggers lead-to-customer conversion.'
    })
    @ApiResponse({ status: HttpStatus.OK, description: 'Booking confirmed.' })
    @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: 'Double allocation or state error.' })
    async confirm(@Param('id') id: string, @Req() req: Request): Promise<Booking> {
        const userId = (req.user as any)?.sub;
        return this.bookingsService.confirmBooking(id, userId);
    }

    @Post(':id/cancel')
    @Permissions('bookings:cancel')
    @ApiOperation({
        summary: 'Cancel Booking',
        description: 'Requires bookings:cancel permission'
    })
    @ApiResponse({ status: HttpStatus.OK, description: 'Booking cancelled.' })
    @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: 'Cannot cancel terminal booking.' })
    async cancel(@Param('id') id: string, @Req() req: Request): Promise<Booking> {
        const userId = (req.user as any)?.sub;
        return this.bookingsService.cancelBooking(id, userId);
    }

    @Post(':id/refund')
    @Permissions('bookings:refund')
    @ApiOperation({
        summary: 'Refund Booking',
        description: 'Requires bookings:refund permission'
    })
    @ApiResponse({ status: HttpStatus.OK, description: 'Booking refunded.' })
    @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: 'Cannot refund booking.' })
    async refund(@Param('id') id: string, @Req() req: Request): Promise<Booking> {
        const userId = (req.user as any)?.sub;
        return this.bookingsService.refundBooking(id, userId);
    }
}
