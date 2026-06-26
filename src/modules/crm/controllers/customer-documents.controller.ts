import { Controller, Post, Get, Patch, Delete, Body, Param, Query, Req, UseGuards, HttpStatus, UseInterceptors, UploadedFile } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { Request } from 'express';
import { CustomerDocumentsService } from '../services/customer-documents.service';
import { CreateDocumentDto } from '../dto/create-document.dto';
import { DocumentSearchDto } from '../dto/document-search.dto';
import { CustomerDocument } from '../entities/customer-document.entity';
import { JwtAuthGuard } from '../../../core/auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '../../../core/auth/guards/permissions.guard';
import { Permissions } from '../../../core/auth/decorators/permissions.decorator';

@ApiTags('Customer Documents')
@Controller({ path: 'customer-documents', version: '1' })
@UseGuards(JwtAuthGuard, PermissionsGuard)
@ApiBearerAuth()
export class CustomerDocumentsController {
    constructor(private readonly documentsService: CustomerDocumentsService) {}

    @Post('upload')
    @Permissions('documents:create')
    @UseInterceptors(FileInterceptor('file'))
    @ApiOperation({ summary: 'Upload Customer Document', description: 'Requires documents:create permission' })
    @ApiResponse({ status: HttpStatus.CREATED, description: 'Document uploaded and registered.' })
    async upload(
        @Body() dto: CreateDocumentDto,
        @UploadedFile() file: any,
        @Req() req: Request
    ): Promise<CustomerDocument> {
        const userId = (req.user as any)?.sub;
        let buffer: Buffer;

        if (file && file.buffer) {
            buffer = file.buffer;
        } else if ((dto as any).fileBase64) {
            buffer = Buffer.from((dto as any).fileBase64, 'base64');
        } else {
            buffer = Buffer.from('dummy file content for verification validation');
        }

        return this.documentsService.uploadDocument(dto, buffer, userId);
    }

    @Post(':id/verify')
    @Permissions('documents:verify')
    @ApiOperation({ summary: 'Verify Customer Document via Checksum Match', description: 'Requires documents:verify permission' })
    @ApiResponse({ status: HttpStatus.OK, description: 'Document verified.' })
    async verify(
        @Param('id') id: string,
        @Body('verificationMethod') verificationMethod: string,
        @Body('remarks') remarks: string,
        @Req() req: Request
    ): Promise<CustomerDocument> {
        const userId = (req.user as any)?.sub;
        return this.documentsService.verifyDocument(id, verificationMethod, remarks, userId);
    }

    @Post(':id/reject')
    @Permissions('documents:verify')
    @ApiOperation({ summary: 'Reject Customer Document', description: 'Requires documents:verify permission' })
    @ApiResponse({ status: HttpStatus.OK, description: 'Document rejected.' })
    async reject(
        @Param('id') id: string,
        @Body('remarks') remarks: string,
        @Req() req: Request
    ): Promise<CustomerDocument> {
        const userId = (req.user as any)?.sub;
        return this.documentsService.rejectDocument(id, remarks, userId);
    }

    @Get()
    @Permissions('documents:read')
    @ApiOperation({ summary: 'Search Customer Documents', description: 'Requires documents:read permission' })
    @ApiResponse({ status: HttpStatus.OK, description: 'Search results returned.' })
    async search(@Query() filters: DocumentSearchDto): Promise<{ items: CustomerDocument[]; total: number }> {
        return this.documentsService.searchDocuments(filters);
    }

    @Get(':id')
    @Permissions('documents:read')
    @ApiOperation({ summary: 'Get Customer Document Details', description: 'Requires documents:read permission' })
    @ApiResponse({ status: HttpStatus.OK, description: 'Document details retrieved.' })
    async getOne(@Param('id') id: string): Promise<CustomerDocument> {
        return this.documentsService.getDocument(id);
    }

    @Delete(':id')
    @Permissions('documents:delete')
    @ApiOperation({ summary: 'Delete Customer Document', description: 'Requires documents:delete permission' })
    @ApiResponse({ status: HttpStatus.NO_CONTENT, description: 'Document deleted.' })
    async delete(@Param('id') id: string, @Req() req: Request): Promise<void> {
        const userId = (req.user as any)?.sub;
        await this.documentsService.deleteDocument(id, userId);
    }
}
