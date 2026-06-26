import { PartialType } from '@nestjs/mapped-types';
import { ApiExtraModels } from '@nestjs/swagger';
import { CreateWorkOrderDto } from './create-work-order.dto';

/**
 * DTO for updating contractor work orders.
 * Supports partial updates (PATCH) of work order details.
 * Reuses validation constraints defined in CreateWorkOrderDto.
 * 
 * Note: Once a work order is APPROVED, IN_PROGRESS, or COMPLETED, it becomes immutable.
 * Subsequent modifications trigger the creation of a Version (N+1) lineage record and archive the previous state.
 */
@ApiExtraModels(CreateWorkOrderDto)
export class UpdateWorkOrderDto extends PartialType(CreateWorkOrderDto) {}
