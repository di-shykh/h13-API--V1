import {CanActivate, ExecutionContext, Injectable} from '@nestjs/common';
import {Request} from 'express';
import {DomainException} from '../../../../core/exceptions/domain-exceptions';
import {Reflector} from '@nestjs/core';
import {IS_PUBLIC_KEY} from '../decorators/public.decorator';
import {DomainExceptionCode} from '../../../../core/exceptions/domain-exception-codes';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class BasicAuthGuard implements CanActivate {
    private readonly validUsername: string;
    private readonly validPassword: string;

    constructor(
        private reflector: Reflector,
        private configService: ConfigService,
    ) {
        this.validUsername = this.configService.get<string>('ADMIN_USERNAME') ?? 'admin';
        this.validPassword = this.configService.get<string>('ADMIN_PASSWORD') ?? 'qwerty';
    }
    async canActivate(context: ExecutionContext): Promise<boolean> {
        const request = context.switchToHttp().getRequest<Request>();

        const authHeader = request.headers.authorization;

        const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY,[
            context.getHandler(),
            context.getClass(),
        ]);
        if(isPublic) {
            return true;
        }
        if (!authHeader || !authHeader.startsWith('Basic ')) {
            throw new DomainException({
                code: DomainExceptionCode.Unauthorized,
                message: 'Unauthorized',
                extensions: [
                    { message: `Unauthorized`, field: '' },
                ]
            });
        }
        const base64Credentials = authHeader.split(' ')[1];
        const credentials = Buffer.from(base64Credentials, 'base64').toString('utf-8');
        const [username, password] = credentials.split(':');

        if (username === this.validUsername && password === this.validPassword) {
            return true;
        } else {
            throw new DomainException({
                code: DomainExceptionCode.Unauthorized,
                message: 'Unauthorized',
                extensions: [
                    { message: `Unauthorized`, field: '' },
                ]
            });
        }
    }
}