import { PartialType } from '@nestjs/mapped-types';
import { ApiExtraModels } from '@nestjs/swagger';
import { CreatePropertyDto } from './create-property.dto';

/**
 * DTO for Property update operations.
 * Supports partial updates (PATCH requests) of property registrations.
 * Automatically marks all fields of CreatePropertyDto as optional while retaining validation rules.
 */
@ApiExtraModels(CreatePropertyDto)
export class UpdatePropertyDto extends PartialType(CreatePropertyDto) {}
