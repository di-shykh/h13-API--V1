import {Injectable, UnauthorizedException} from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { ConfigService } from '@nestjs/config';
import { Request } from 'express';

@Injectable()
export class RefreshTokenStrategy extends PassportStrategy(Strategy, 'jwt-refresh') {
    constructor(private configService: ConfigService) {
        super({
            jwtFromRequest: ExtractJwt.fromExtractors([
                (request: Request)=> {
                    return request?.cookies?.refreshToken;
                }
            ]),
            ignoreExpiration: false,
            secretOrKey: configService.get<string>('JWT_SECRET') || 'default_secret_fallback',
        });
    }
    async validate(payload: any) {
        if (!payload.deviceId) {
            throw new UnauthorizedException('Token does not contain deviceId');
        }
        return {
            userId: payload.sub || payload.userId,
            deviceId: payload.deviceId,
        }
    }
}