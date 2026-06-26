import { PartialType } from '@nestjs/mapped-types';
import { ApiExtraModels } from '@nestjs/swagger';
import { CreateVendorDto } from './create-vendor.dto';

/**
 * DTO for Vendor update operations.
 * Supports partial updates (PATCH requests) of vendor information.
 * Automatically marks all fields of CreateVendorDto as optional while retaining their validation rules.
 */
@ApiExtraModels(CreateVendorDto)
export class UpdateVendorDto extends PartialType(CreateVendorDto) {}
