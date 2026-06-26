import { Injectable, Logger } from '@nestjs/common';
import * as fs from 'fs';
import * as path from 'path';

@Injectable()
export class DocumentStorageService {
    private readonly logger = new Logger(DocumentStorageService.name);
    private readonly localStorageDir = path.join(process.cwd(), 'storage');

    constructor() {
        if (!fs.existsSync(this.localStorageDir)) {
            fs.mkdirSync(this.localStorageDir, { recursive: true });
        }
    }

    async upload(bucket: string, key: string, fileBuffer: Buffer, mimeType: string): Promise<string> {
        this.logger.log(`Uploading file to bucket: ${bucket}, key: ${key}`);
        const targetPath = path.join(this.localStorageDir, bucket, key);
        const dir = path.dirname(targetPath);
        if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true });
        }
        await fs.promises.writeFile(targetPath, fileBuffer);
        return `local://${bucket}/${key}`;
    }

    async download(bucket: string, key: string): Promise<Buffer> {
        this.logger.log(`Downloading file from bucket: ${bucket}, key: ${key}`);
        const targetPath = path.join(this.localStorageDir, bucket, key);
        if (!fs.existsSync(targetPath)) {
            throw new Error(`File not found: ${bucket}/${key}`);
        }
        return fs.promises.readFile(targetPath);
    }

    async delete(bucket: string, key: string): Promise<void> {
        this.logger.log(`Deleting file from bucket: ${bucket}, key: ${key}`);
        const targetPath = path.join(this.localStorageDir, bucket, key);
        if (fs.existsSync(targetPath)) {
            await fs.promises.unlink(targetPath);
        }
    }

    async exists(bucket: string, key: string): Promise<boolean> {
        this.logger.log(`Checking existence in bucket: ${bucket}, key: ${key}`);
        const targetPath = path.join(this.localStorageDir, bucket, key);
        return fs.existsSync(targetPath);
    }

    async generateSignedUrl(bucket: string, key: string, expiresSeconds: number = 3600): Promise<string> {
        this.logger.log(`Generating signed URL for bucket: ${bucket}, key: ${key}`);
        return `http://localhost:3000/storage/${bucket}/${key}?expires=${expiresSeconds}`;
    }
}
