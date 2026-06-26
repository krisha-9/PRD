import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class FinanceKeyProvider {
    constructor(private readonly configService: ConfigService) {}

    getKey(version: string): Buffer {
        const formattedVersion = version.replace(/-/g, '_').toUpperCase();
        const envVarName = `FINANCE_ENCRYPTION_KEY_${formattedVersion}`;
        
        let keyHex = process.env[envVarName] || this.configService.get<string>('FINANCE_ENCRYPTION_KEY');
        if (!keyHex) {
            keyHex = '000102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f';
        }
        return Buffer.from(keyHex, 'hex');
    }
}
