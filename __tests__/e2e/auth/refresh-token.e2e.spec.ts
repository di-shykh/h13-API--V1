import { HttpStatus, INestApplication } from '@nestjs/common';
import request from 'supertest';
import { generateBasicAuthToken } from '../../utils/auth-utils';
import { createUser } from '../../utils/users/create-user';
import { loginUser } from '../../utils/users/login-user';
import { AUTH_PATH } from '../../../src/core/paths/paths';
import { clearDatabase, initApp } from '../../helpers/app-helper';
import { getCookiesString, hasCookieWithName } from '../../utils/auth/cookies.helpers';

describe('Auth Controller (e2e) - Refresh Token', () => {
    let app: INestApplication;

    const TEST_USER = {
        login: 'Refresh',
        password: 'password123',
        email: 'refresh@example.com'
    };

    const adminToken: string = generateBasicAuthToken();

    beforeAll(async () => {
        app = await initApp();
    });

    beforeEach(async () => {
        await clearDatabase(app);
        // Создаем пользователя для тестов
        await createUser(app, adminToken, TEST_USER);
    });

    afterAll(async () => {
        await app.close();
    });

    describe('POST /auth/refresh-token', () => {
        describe('Successful refresh scenarios', () => {
            it('should return new access and refresh tokens when cookie is valid', async () => {
                // 1. Логинимся, чтобы получить валидные токены
                const { accessToken, refreshTokenCookie } = await loginUser(app, {
                    loginOrEmail: TEST_USER.login,
                    password: TEST_USER.password,
                });

                expect(accessToken).toBeDefined();
                expect(refreshTokenCookie).toBeDefined();

                // Ждем 100мс, чтобы iat нового токена отличался от старого
                await new Promise(r => setTimeout(r, 1100));
                const cleanCookie = refreshTokenCookie.split(';')[0];

                // 2. Делаем запрос на refresh-token
                const response = await request(app.getHttpServer())
                    .post(`${AUTH_PATH}/refresh-token`)
                    .set('Cookie', cleanCookie)
                    .expect(HttpStatus.OK);

                // 3. Проверяем, что вернулся новый accessToken
                expect(response.body.accessToken).toBeDefined();
                expect(response.body.accessToken).not.toBe(accessToken);

                // 4. Проверяем, что в ответе есть новая кука refreshToken
                const newCookies = getCookiesString(response);
                expect(hasCookieWithName(newCookies, 'refreshToken')).toBe(true);
                expect(newCookies).not.toBe(refreshTokenCookie); // Кука должна обновиться
            });

            it('should invalidate the old refresh token after refreshing', async () => {
                // 1. Логинимся
                const { refreshTokenCookie } = await loginUser(app, {
                    loginOrEmail: TEST_USER.login,
                    password: TEST_USER.password,
                });
                await new Promise(r => setTimeout(r, 1100));
                const cleanCookie = refreshTokenCookie.split(';')[0];

                // 2. Делаем refresh (успешно)
                await request(app.getHttpServer())
                    .post(`${AUTH_PATH}/refresh-token`)
                    .set('Cookie', cleanCookie)
                    .expect(HttpStatus.OK);

                // 3. Пытаемся использовать СТАРЫЙ токен еще раз
                // Ожидаем 401, потому что старый токен был отозван
                await request(app.getHttpServer())
                    .post(`${AUTH_PATH}/refresh-token`)
                    .set('Cookie', refreshTokenCookie)
                    .expect(HttpStatus.UNAUTHORIZED);
            });
        });

        describe('Failed refresh scenarios', () => {
            it('should return 401 if refreshToken cookie is missing', async () => {
                await request(app.getHttpServer())
                    .post(`${AUTH_PATH}/refresh-token`)
                    .expect(HttpStatus.UNAUTHORIZED);
            });

            it('should return 401 if refreshToken is malformed', async () => {
                await request(app.getHttpServer())
                    .post(`${AUTH_PATH}/refresh-token`)
                    .set('Cookie', 'refreshToken=invalid.token.here')
                    .expect(HttpStatus.UNAUTHORIZED);
            });

            it('should return 401 if refreshToken is expired', async () => {
                // 1. Логинимся
                const { refreshTokenCookie } = await loginUser(app, {
                    loginOrEmail: TEST_USER.login,
                    password: TEST_USER.password,
                });

                // 2. Ждем 21 секунду, чтобы refresh токен (20 сек) истек
                await new Promise(r => setTimeout(r, 21000));

                // 3. Пытаемся обновить
                await request(app.getHttpServer())
                    .post(`${AUTH_PATH}/refresh-token`)
                    .set('Cookie', refreshTokenCookie)
                    .expect(HttpStatus.UNAUTHORIZED);
            }, 25000); // Увеличиваем таймаут Jest для этого теста
        });
    });
});