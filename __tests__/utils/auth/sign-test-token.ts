import jwt from 'jsonwebtoken';
import {TestConfigService} from "../../../src/core/test-config.service";

export function signTestToken(userId: string): string {
    const config = TestConfigService.getInstance();
    const secret = config?.get('JWT_SECRET') ?? process.env.JWT_SECRET;
    if (!secret) {
        throw new Error('Тестовая ошибка: process.env.JWT_SECRET не инициализирован в Jest!');
    }
    const token= jwt.sign({ userId }, secret, {
        expiresIn: '5m',
    });
    return token;
}