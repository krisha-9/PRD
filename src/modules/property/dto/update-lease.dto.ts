import { PartialType } from '@nestjs/mapped-types';
import { ApiExtraModels } from '@nestjs/swagger';
import { CreateLeaseDto } from './create-lease.dto';

/**
 * DTO for LeaseAgreement update operations.
 * Supports partial updates (PATCH requests) of lease registrations.
 * Automatically marks all fields of CreateLeaseDto as optional while retaining validation rules.
 */
@ApiExtraModels(CreateLeaseDto)
export class UpdateLeaseDto extends PartialType(CreateLeaseDto) {}
