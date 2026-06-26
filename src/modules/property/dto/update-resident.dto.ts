import { PartialType } from '@nestjs/mapped-types';
import { ApiExtraModels } from '@nestjs/swagger';
import { CreateResidentDto } from './create-resident.dto';

/**
 * DTO for Resident update operations.
 * Supports partial updates (PATCH requests) of resident records.
 * Automatically marks all fields of CreateResidentDto as optional while retaining validation rules.
 */
@ApiExtraModels(CreateResidentDto)
export class UpdateResidentDto extends PartialType(CreateResidentDto) {}
