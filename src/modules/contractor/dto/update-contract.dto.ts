import { PartialType } from '@nestjs/mapped-types';
import { ApiExtraModels } from '@nestjs/swagger';
import { CreateContractDto } from './create-contract.dto';

/**
 * DTO for updating contractor contracts.
 * Supports partial updates (PATCH) of contract details.
 * Reuses validation constraints defined in CreateContractDto.
 * 
 * Note: Once a contract is APPROVED or ACTIVE, it becomes immutable.
 * Editing an approved/active contract will archive the previous version and spawn a Version (N+1) lineage record.
 */
@ApiExtraModels(CreateContractDto)
export class UpdateContractDto extends PartialType(CreateContractDto) {}
