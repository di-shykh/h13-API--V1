import { Module,Global, } from '@nestjs/common';
import { UsersController } from './api/users-controller';
import { MongooseModule } from '@nestjs/mongoose';
import { User, UserSchema } from './domain/user.entity';
import { UsersRepository } from './infrastructure/users.repository';
import { UsersQueryRepository } from './infrastructure/query/users.query-repository';
import { UsersExternalQueryRepository } from './infrastructure/external-query/users.external-query-repository';
import { UsersExternalService } from './application/users.external-service';
import {AuthController} from "./api/auth.controller";
import {AuthQueryRepository} from "./infrastructure/query/auth.query-repository";
import {AuthService} from "./application/auth.service";
import {LocalStrategy} from "./guards/local/local.strategy";
import {CryptoService} from "./application/crypto.service";
import { JwtStrategy } from './guards/bearer/jwt.strategy';
import {EmailService} from "../notifications/email.service";
import { MailerModule } from '@nestjs-modules/mailer';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import {PasswordRecovery, PasswordRecoverySchema} from "./domain/password-recovery.entity";
import {PasswordRecoveryRepository} from "./infrastructure/password-recovery.repository";
import {NotificationsModule} from "../notifications/notifications.module";
import {RateLimit, RateLimitSchema} from "./domain/rate-limit.entity";
import {AppConfigModule} from "../../config.module";
import {CqrsModule} from "@nestjs/cqrs";
import {UpdateUserHandler} from "./application/use-cases/update-user.use-case";
import {CreateUserHandler} from "./application/use-cases/create-user.use-case";
import {RegisterUserHandler} from "./application/use-cases/register-user.use-case";
import {UsersFactory} from "./application/users-factory.service";
import {DeleteUserHandler} from "./application/use-cases/delete-user.use-case";
import {SecurityDevicesQueryRepository} from "./infrastructure/query/securityDevices.query-repository";
import {SecurityController} from "./api/security.controller";
import {Device, DeviceSchema} from "./domain/device.entity";
import {DeleteDeviceCommand, DeleteDeviceHandler} from "./application/use-cases/delete-device.use-case";
import {DeleteDevicesListHandler} from "./application/use-cases/delete-devices-list.use-case";
import {DevicesRepository} from "./infrastructure/devices.repository";
import {RefreshTokenStrategy} from "./guards/bearer/refresh-token.strategy";
import {LocalAuthWithValidationGuard} from "./guards/local/local-auth-with-validation.guard";
import {LocalAuthGuard} from "./guards/local/local-auth.guard";
import {LoginUserHandler} from "./application/use-cases/login-user.use-case";
import {RefreshTokensHandler} from "./application/use-cases/refresh-token.use-case";
import {LogoutHandler} from "./application/use-cases/logout.use-case";
import {ConfirmUserRegistrationHandler} from "./application/use-cases/confirm-user-registration.use-case";
import {CreateNewPasswordHandler} from "./application/use-cases/new-password.use-case";
import {PasswordRecoveryCommandHandler} from "./application/use-cases/password-recovery.use-case";
import {ResendEmailCommandHandler} from "./application/use-cases/resend-email.use-case";


@Global()
@Module({
    imports: [
        // ConfigModule.forRoot({
        //     isGlobal: true, // Чтобы был доступен везде
        // }),
        CqrsModule,
        JwtModule.registerAsync({
            // secret: 'access-token-secret', //TODO: move to env. will be in the following lessons
            // signOptions: { expiresIn: '5m' }, // Время жизни токена
            imports: [AppConfigModule],
            inject: [ConfigService],
            useFactory: async (configService: ConfigService) => {
                const jwtSecret = configService.get<string>('JWT_SECRET');

                if (!jwtSecret) {
                    throw new Error('Критическая ошибка: Переменная JWT_SECRET не найдена в файлах окружения .env!');
                }

                return {
                    secret: jwtSecret,
                    signOptions: { expiresIn: '5m' }, // Время жизни токена
                };
            },
        }),
        MongooseModule.forFeature([
            { name: User.name, schema: UserSchema },
            { name: PasswordRecovery.name, schema: PasswordRecoverySchema},
            { name: RateLimit.name, schema: RateLimitSchema },//!не факт что нужно
            { name: Device.name, schema: DeviceSchema },
        ]),
        MailerModule.forRootAsync({
            imports: [ConfigModule],
            useFactory: async (configService: ConfigService) => ({
                transport: {
                    host: configService.get<string>('MAIL_HOST'),
                    port: configService.get<number>('MAIL_PORT'),
                    secure: false,
                    auth: {
                        user: configService.get<string>('MAIL_USER'),
                        pass: configService.get<string>('MAIL_PASSWORD'),
                    },
                    // streamTransport: true, // <--- Письма сохраняются локально, а не отправляются по сети
                    // newline: 'unix',
                    // buffer: true,
                },
                defaults: {
                    from: `"No Reply" <${configService.get<string>('MAIL_FROM')}>`,
                },
            }),
            inject: [ConfigService],
        }),
        NotificationsModule,
    ],
    controllers: [UsersController, AuthController, SecurityController],
    providers: [
        UsersRepository,
        UsersQueryRepository,
        UsersExternalQueryRepository,
        UsersExternalService,
        SecurityDevicesQueryRepository,
        DevicesRepository,
        AuthQueryRepository,
        AuthService,
        LocalStrategy,
        CryptoService,
        JwtStrategy,
        EmailService,
        PasswordRecoveryRepository,
        UpdateUserHandler,
        CreateUserHandler,
        RegisterUserHandler,
        UsersFactory,
        DeleteUserHandler,
        DeleteDeviceHandler,
        DeleteDevicesListHandler,
        RefreshTokenStrategy,
        LocalAuthWithValidationGuard,
        LocalAuthGuard,
        LoginUserHandler,
        RefreshTokensHandler,
        LogoutHandler,
        ConfirmUserRegistrationHandler,
        CreateNewPasswordHandler,
        PasswordRecoveryCommandHandler,
        ResendEmailCommandHandler,
    ],
    exports: [
        UsersRepository,
        UsersExternalQueryRepository,
        UsersExternalService,
        AuthService,
        JwtModule,
        MongooseModule,
    ],
})
export class UserAccountsModule {}
