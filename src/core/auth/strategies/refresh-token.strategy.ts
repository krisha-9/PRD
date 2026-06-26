import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { Request } from 'express';
import { ConfigService } from '@nestjs/config';
import { RefreshTokenPayload } from '../interfaces/jwt-payload.interface';

@Injectable()
export class RefreshTokenStrategy extends PassportStrategy(Strategy, 'jwt-refresh') {
    constructor(private readonly configService: ConfigService) {
        super({
            jwtFromRequest: ExtractJwt.fromBodyField('refreshToken'),
            ignoreExpiration: false,
            secretOrKey: configService.get<string>('jwt.refreshSecret'),
            passReqToCallback: true,
        });
    }

    /**
     * Validates the refresh token payload.
     * Attaches refresh token payload and raw token string to request context.
     */
    async validate(req: Request, payload: RefreshTokenPayload): Promise<RefreshTokenPayload & { refreshToken: string }> {
        const refreshToken = req.body?.refreshToken;
        if (!refreshToken) {
            throw new UnauthorizedException('Refresh token is required');
        }
        if (payload.type !== 'refresh') {
            throw new UnauthorizedException('Invalid token type');
        }
        return { ...payload, refreshToken };
    }
}
