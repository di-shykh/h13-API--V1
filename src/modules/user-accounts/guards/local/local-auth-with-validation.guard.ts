import { CanActivate, ExecutionContext, Injectable, BadRequestException } from '@nestjs/common';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { LoginInputDto } from '../../api/input-dto/login.input-dto';
import { LocalAuthGuard } from './local-auth.guard';

@Injectable()
export class LocalAuthWithValidationGuard implements CanActivate {
    constructor(private localAuthGuard: LocalAuthGuard) {} // <-- Внедряем LocalAuthGuard

    async canActivate(context: ExecutionContext): Promise<boolean> {
        const req = context.switchToHttp().getRequest();

        // 1. Валидируем DTO
        const dto = plainToInstance(LoginInputDto, req.body);
        const errors = await validate(dto);

        if (errors.length > 0) {
            throw new BadRequestException({
                errorsMessages: errors.map(e => ({
                    message: Object.values(e.constraints || {})[0] || 'Invalid value',
                    field: e.property,
                })),
            });
        }

        // 2. Вызываем LocalAuthGuard (он уже внедрен через DI)
        return this.localAuthGuard.canActivate(context) as Promise<boolean>;
    }
}