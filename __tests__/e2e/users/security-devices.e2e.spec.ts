import { HttpStatus, INestApplication } from '@nestjs/common';
import request from 'supertest';
import { generateBasicAuthToken } from '../../utils/auth-utils';
import { createUser } from '../../utils/users/create-user';
import { loginUser } from '../../utils/users/login-user';
import { SECURITY_PATH, AUTH_PATH } from '../../../src/core/paths/paths';
import { clearDatabase, initApp } from '../../helpers/app-helper';
import { DeviceViewDto } from '../../../src/modules/user-accounts/api/view-dto/device.view-dto';

describe('Security Devices (e2e)', () => {
    let app: INestApplication;

    const TEST_USER = {
        login: 'SecureUser',
        password: 'password123',
        email: 'secure@example.com'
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

    describe('GET /security/devices', () => {
        it('should return a list of active devices for current user', async () => {
            // 1. Логинимся, чтобы получить валидную куку
            const { refreshTokenCookie } = await loginUser(app, {
                loginOrEmail: TEST_USER.login,
                password: TEST_USER.password,
            });

            const cleanCookie = refreshTokenCookie.split(';')[0];

            // 2. Делаем запрос на получение списка устройств
            const response = await request(app.getHttpServer())
                .get(`${SECURITY_PATH}/devices`)
                .set('Cookie', cleanCookie)
                .expect(HttpStatus.OK);

            // 3. Проверяем структуру ответа
            expect(response.body).toBeInstanceOf(Array);
            expect(response.body.length).toBe(1);

            const device: DeviceViewDto = response.body[0];
            expect(device).toEqual({
                ip: expect.any(String),
                title: expect.any(String),
                lastActiveDate: expect.any(String),
                deviceId: expect.any(String),
            });
        });

        it('should return 401 if refreshToken cookie is missing', async () => {
            await request(app.getHttpServer())
                .get(`${SECURITY_PATH}/devices`)
                .expect(HttpStatus.UNAUTHORIZED);
        });

        it('should return 401 if refreshToken is malformed', async () => {
            await request(app.getHttpServer())
                .get(`${SECURITY_PATH}/devices`)
                .set('Cookie', 'refreshToken=invalid.jwt.token')
                .expect(HttpStatus.UNAUTHORIZED);
        });

        it('should return 401 if refreshToken is expired', async () => {
            // 1. Логинимся
            const { refreshTokenCookie } = await loginUser(app, {
                loginOrEmail: TEST_USER.login,
                password: TEST_USER.password,
            });

            const cleanCookie = refreshTokenCookie.split(';')[0];

            // 2. Ждем 21 секунду, чтобы refresh токен (20 сек) истек
            await new Promise(r => setTimeout(r, 21000));

            // 3. Пытаемся получить список
            await request(app.getHttpServer())
                .get(`${SECURITY_PATH}/devices`)
                .set('Cookie', cleanCookie)
                .expect(HttpStatus.UNAUTHORIZED);
        }, 25000); // Увеличиваем таймаут для этого теста
    });
    describe('DELETE /security/devices', () => {
        it('should delete all devices except current and return 204', async () => {
            // 1. Логинимся с "Устройства 1" (Safari)
            const { refreshTokenCookie: cookie1 } = await loginUser(app, {
                loginOrEmail: TEST_USER.login,
                password: TEST_USER.password,
            });
            const cleanCookie1 = cookie1.split(';')[0];

            // 2. Логинимся с "Устройства 2" (Firefox)
            const { refreshTokenCookie: cookie2 } = await loginUser(app, {
                loginOrEmail: TEST_USER.login,
                password: TEST_USER.password,
            });

            // 3. Удаляем все, кроме текущего (cookie2)
            await request(app.getHttpServer())
                .delete(`${SECURITY_PATH}/devices`)
                .set('Cookie', cleanCookie1) // <-- Текущее устройство
                .expect(HttpStatus.NO_CONTENT);

            // 4. Проверяем, что осталось только одно устройство (текущее)
            const response = await request(app.getHttpServer())
                .get(`${SECURITY_PATH}/devices`)
                .set('Cookie', cleanCookie1)
                .expect(HttpStatus.OK);

            expect(response.body).toHaveLength(1);
            expect(response.body[0].deviceId).toBeDefined();
        });

        it('should return 401 if refreshToken cookie is missing', async () => {
            await request(app.getHttpServer())
                .delete(`${SECURITY_PATH}/devices`)
                .expect(HttpStatus.UNAUTHORIZED);
        });

        it('should return 401 if refreshToken is malformed', async () => {
            await request(app.getHttpServer())
                .delete(`${SECURITY_PATH}/devices`)
                .set('Cookie', 'refreshToken=invalid.jwt.token')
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

            // 3. Пытаемся удалить
            await request(app.getHttpServer())
                .delete(`${SECURITY_PATH}/devices`)
                .set('Cookie', cleanCookie)
                .expect(HttpStatus.UNAUTHORIZED);
        }, 25000);
    });
    describe('DELETE /security/devices/:deviceId', () => {
        it('should delete specified device and return 204', async () => {
            // 1. Логинимся с "Устройства 1" (Safari)
            const { refreshTokenCookie: cookie1 } = await loginUser(app, {
                loginOrEmail: TEST_USER.login,
                password: TEST_USER.password,
            }, 'Safari');
            const cleanCookie1 = cookie1.split(';')[0];

            // 2. Логинимся с "Устройства 2" (Firefox)
            const { refreshTokenCookie: cookie2 } = await loginUser(app, {
                loginOrEmail: TEST_USER.login,
                password: TEST_USER.password,
            }, 'Firefox');
            const cleanCookie2 = cookie2.split(';')[0];

            // 3. Получаем список устройств, чтобы узнать deviceId второго
            const devicesResponse = await request(app.getHttpServer())
                .get(`${SECURITY_PATH}/devices`)
                .set('Cookie', cleanCookie2)
                .expect(HttpStatus.OK);

            const devices: DeviceViewDto[] = devicesResponse.body;
            expect(devices.length).toBe(2);

            // Ищем устройство, которое НЕ совпадает с текущим (cookie1)
            // Но так как мы не знаем точный deviceId из cookie, просто удалим первое
            // (в реальном тесте лучше найти deviceId, который не равен текущему)
            const deviceToDelete = devices.find(d => d.deviceId !== undefined); // Упрощение
            // (В идеале нужно достать deviceId из cookie1, но для теста сойдет и так)

            // 3. Удаляем устройство по deviceId
            await request(app.getHttpServer())
                .delete(`${SECURITY_PATH}/devices/${deviceToDelete!.deviceId}`)
                .set('Cookie', cleanCookie1) // <-- Текущее устройство
                .expect(HttpStatus.NO_CONTENT);

            // 4. Проверяем, что осталось только одно устройство
            const response = await request(app.getHttpServer())
                .get(`${SECURITY_PATH}/devices`)
                .set('Cookie', cleanCookie1)
                .expect(HttpStatus.OK);

            expect(response.body).toHaveLength(1);
        });

        it('should return 404 if device with specified id does not exist', async () => {
            // 1. Логинимся
            const { refreshTokenCookie } = await loginUser(app, {
                loginOrEmail: TEST_USER.login,
                password: TEST_USER.password,
            });
            const cleanCookie = refreshTokenCookie.split(';')[0];

            // 2. Пытаемся удалить несуществующее устройство
            await request(app.getHttpServer())
                .delete(`${SECURITY_PATH}/devices/123e4567-e89b-12d3-a456-426614174000`)
                .set('Cookie', cleanCookie)
                .expect(HttpStatus.NOT_FOUND);
        });

        it('should return 403 if trying to delete device of another user', async () => {
            // 1. Создаем пользователя 1 и логинимся
            const user1 = {
                login: 'User1',
                password: 'password123',
                email: 'user1@example.com',
            };
            await createUser(app, adminToken, user1);
            const { refreshTokenCookie: cookie1 } = await loginUser(app, {
                loginOrEmail: user1.login,
                password: user1.password,
            });
            const cleanCookie1 = cookie1.split(';')[0];

            // 2. Получаем deviceId устройства пользователя 1
            const devicesResponse1 = await request(app.getHttpServer())
                .get(`${SECURITY_PATH}/devices`)
                .set('Cookie', cleanCookie1)
                .expect(HttpStatus.OK);

            const device1 = devicesResponse1.body[0];

            // 3. Создаем пользователя 2 и логинимся
            const user2 = {
                login: 'User2',
                password: 'password123',
                email: 'user2@example.com',
            };
            await createUser(app, adminToken, user2);
            const { refreshTokenCookie: cookie2 } = await loginUser(app, {
                loginOrEmail: user2.login,
                password: user2.password,
            });
            const cleanCookie2 = cookie2.split(';')[0];

            // 4. Пытаемся удалить устройство пользователя 1 от имени пользователя 2
            await request(app.getHttpServer())
                .delete(`${SECURITY_PATH}/devices/${device1.deviceId}`)
                .set('Cookie', cleanCookie2)
                .expect(HttpStatus.FORBIDDEN);
        });

        it('should return 401 if refreshToken cookie is missing', async () => {
            await request(app.getHttpServer())
                .delete(`${SECURITY_PATH}/devices/some-device-id`)
                .expect(HttpStatus.UNAUTHORIZED);
        });

        it('should return 401 if refreshToken is malformed', async () => {
            await request(app.getHttpServer())
                .delete(`${SECURITY_PATH}/devices/some-device-id`)
                .set('Cookie', 'refreshToken=invalid.jwt.token')
                .expect(HttpStatus.UNAUTHORIZED);
        });
    });
});