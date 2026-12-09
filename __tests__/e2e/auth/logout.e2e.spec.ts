import { HttpStatus, INestApplication } from '@nestjs/common';
import request from 'supertest';
import { generateBasicAuthToken } from '../../utils/auth-utils';
import { createUser } from '../../utils/users/create-user';
import { loginUser } from '../../utils/users/login-user';
import { AUTH_PATH } from '../../../src/core/paths/paths';
import { clearDatabase, initApp } from '../../helpers/app-helper';

describe('Auth Controller (e2e) - Logout', () => {
    let app: INestApplication;

    const TEST_USER = {
        login: 'Logout', // короткий логин, чтобы прошел валидацию
        password: 'password123',
        email: 'logout@example.com'
    };

    const adminToken: string = generateBasicAuthToken();

    beforeAll(async () => {
        app = await initApp();
    });

    beforeEach(async () => {
        await clearDatabase(app);
        await createUser(app, adminToken, TEST_USER);
    });

    afterAll(async () => {
        await app.close();
    });

    describe('POST /auth/logout', () => {

        it('should return 204 and clear cookie when refreshToken is valid', async () => {
            // 1. Логинимся, чтобы получить валидную куку
            const { refreshTokenCookie } = await loginUser(app, {
                loginOrEmail: TEST_USER.login,
                password: TEST_USER.password,
            });

            // Обрезаем куку до "refreshToken=..." для передачи в заголовке
            const cleanCookie = refreshTokenCookie.split(';')[0];

            // 2. Делаем logout
            const response = await request(app.getHttpServer())
                .post(`${AUTH_PATH}/logout`)
                .set('Cookie', cleanCookie)
                .expect(HttpStatus.NO_CONTENT);

            // 3. Проверяем, что сервер очистил куку (отправил Set-Cookie с пустым значением и истекшим сроком)
            const setCookieHeaders = response.headers['set-cookie'];
            expect(setCookieHeaders).toBeDefined();

            // Обычно clearCookie отправляет куку с пустым значением и expires в прошлом
            const cookieString = Array.isArray(setCookieHeaders) ? setCookieHeaders[0] : setCookieHeaders;
            expect(cookieString).toContain('refreshToken=');
            // В NestJS res.clearCookie() ставит Expires в прошлое (1970 год)
            expect(cookieString).toContain('Expires=Thu, 01 Jan 1970');
        });

        it('should return 401 if refreshToken cookie is missing', async () => {
            await request(app.getHttpServer())
                .post(`${AUTH_PATH}/logout`)
                .expect(HttpStatus.UNAUTHORIZED);
        });

        it('should return 401 if refreshToken is malformed', async () => {
            await request(app.getHttpServer())
                .post(`${AUTH_PATH}/logout`)
                .set('Cookie', 'refreshToken=invalid.jwt.token')
                .expect(HttpStatus.UNAUTHORIZED);
        });

        it('should return 401 if trying to use the same refreshToken twice', async () => {
            // 1. Логинимся
            const { refreshTokenCookie } = await loginUser(app, {
                loginOrEmail: TEST_USER.login,
                password: TEST_USER.password,
            });
            const cleanCookie = refreshTokenCookie.split(';')[0];

            // 2. Первый logout (успешный)
            await request(app.getHttpServer())
                .post(`${AUTH_PATH}/logout`)
                .set('Cookie', cleanCookie)
                .expect(HttpStatus.NO_CONTENT);

            // 3. Второй logout с той же кукой (сессия уже удалена)
            await request(app.getHttpServer())
                .post(`${AUTH_PATH}/logout`)
                .set('Cookie', cleanCookie)
                .expect(HttpStatus.UNAUTHORIZED);
        });

        it('should return 401 if refreshToken is expired', async () => {
            // 1. Логинимся
            const { refreshTokenCookie } = await loginUser(app, {
                loginOrEmail: TEST_USER.login,
                password: TEST_USER.password,
            });
            const cleanCookie = refreshTokenCookie.split(';')[0];

            // 2. Ждем 21 секунду (токен живет 20 сек)
            await new Promise(r => setTimeout(r, 21000));

            // 3. Пытаемся сделать logout
            await request(app.getHttpServer())
                .post(`${AUTH_PATH}/logout`)
                .set('Cookie', cleanCookie)
                .expect(HttpStatus.UNAUTHORIZED);
        }, 25000); // Увеличиваем таймаут для этого теста
    });
});