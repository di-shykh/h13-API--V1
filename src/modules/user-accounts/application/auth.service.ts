import { Injectable } from '@nestjs/common';
import {UsersRepository} from "../infrastructure/users.repository";
import {CryptoService} from "./crypto.service";
import { JwtService } from '@nestjs/jwt';
import { UserContextDto } from '../guards/dto/user-context.dto';
import {DomainException} from "../../../core/exceptions/domain-exceptions";
import {DomainExceptionCode} from "../../../core/exceptions/domain-exception-codes";
import {PasswordRecovery} from "../domain/password-recovery.entity";
import {PasswordRecoveryRepository} from "../infrastructure/password-recovery.repository";
import {UpdateUserInputDto} from "../api/input-dto/update-user.input-dto";
import { randomUUID } from 'crypto';
import {EmailService} from "../../notifications/email.service";
import {DevicesRepository} from "../infrastructure/devices.repository";
import { Device } from '../domain/device.entity';

@Injectable()
export class AuthService {
    constructor(
        private usersRepository: UsersRepository,
        private jwtService: JwtService,
        private cryptoService: CryptoService,
        private passwordRecoveryRepository: PasswordRecoveryRepository,
        private emailService: EmailService,
        private devicesRepository: DevicesRepository
    ) {}
    async login(userId: string, title: string, ip: string): Promise<{accessToken: string, refreshToken: string}>  {
        const existingDevice = await this.devicesRepository.findByUserIdAndTitle(userId, title);

        const deviceId: string = existingDevice ? existingDevice.deviceId : crypto.randomUUID();

        const accessToken = this.jwtService.sign({ userId }, { expiresIn: '10s' });
        const refreshToken = this.jwtService.sign({ userId, deviceId }, { expiresIn: '20s' });

        const decoded = this.jwtService.decode(refreshToken) as {iat: number};
        const issuedAt = new Date(decoded.iat * 1000).toISOString();

        if(existingDevice) {
            existingDevice.updateRefreshToken(refreshToken, issuedAt, ip);
            await this.devicesRepository.save(existingDevice);
        }
        else {
            const deviceDto = {
                userId,
                deviceId,
                title,
                ip,
                iat: decoded.iat,
                refreshToken,
            };
            const device = Device.createInstance(deviceDto);
            await this.devicesRepository.save(device);
        }

        return { accessToken, refreshToken };
    }
    async refreshToken(userId: string, deviceId: string, title: string, ip: string, oldRefreshToken: string): Promise<{accessToken: string, refreshToken: string}>  {
        const existingDevice = await this.devicesRepository.findByUserIdAndDeviceId(userId, deviceId);
        if(!existingDevice || existingDevice.refreshToken !== oldRefreshToken) {
            throw new DomainException({
                code: DomainExceptionCode.Unauthorized, // Или твой код для просроченной сессии
                message: 'Invalid refresh token',
                extensions: [],
            });
        }
        const accessToken = this.jwtService.sign({ userId }, { expiresIn: '10s' });
        const refreshToken = this.jwtService.sign({ userId, deviceId }, { expiresIn: '20s' });

        const decoded = this.jwtService.decode(refreshToken) as {iat: number};
        const issuedAt = new Date(decoded.iat * 1000).toISOString();

        existingDevice.updateRefreshToken(refreshToken, issuedAt, ip);
        await this.devicesRepository.save(existingDevice);

        return { accessToken, refreshToken };
    }
    async logout(userId: string, deviceId: string, refreshToken: string): Promise<void> {
        const device = await this.devicesRepository.findByUserIdAndDeviceId(userId, deviceId);

        if (!device || device.refreshToken !== refreshToken) {
            throw new DomainException({
                code: DomainExceptionCode.Unauthorized,
                message: 'Invalid refresh token',
                extensions: [],
            });
        }
        await this.devicesRepository.deleteByDeviceId(deviceId);
    }
    async validateUser(loginOrEmail: string, password: string): Promise<UserContextDto | null> {
        const user = await this.usersRepository.findByLoginOrEmail(loginOrEmail)
        if (!user) {
            return null;
        }
        const isPasswordValid = await this.cryptoService.checkPassword(password, user.passwordHash)
        if (!isPasswordValid) {
            return null;
        }
        return {userId: user._id.toString()};
    }
    async confirmUserRegistration(code: string) {
        if(!code || code.length !== 36) {
            throw new DomainException({
                code: DomainExceptionCode.BadRequest,
                message: `Invalid confirmation code format`,
                extensions: [
                    { message: `Invalid confirmation code format`, field: 'code' },
                ]
            })
        }
        const user = await this.usersRepository.findByConfirmationCode(code)
        if (!user) {
            throw new DomainException({
                code: DomainExceptionCode.BadRequest,
                message: `Code does not exist`,
                extensions: [
                    { message: `Code does not exist`, field: 'code' },
                ]
            })
        }
        user.confirmEmail(code);
        await this.usersRepository.save(user);
    }
    async newPassword(newPassword: string, recoveryCode: string) {
        const recoveryResult = await this.passwordRecoveryRepository.findByCode(recoveryCode);
        if (!recoveryResult) {
            throw new DomainException({
                code: DomainExceptionCode.BadRequest,
                message: `Code does not exist`,
                extensions: [
                    { message: `Code does not exist`, field: 'code' },
                ]
            })
        }
        if(!recoveryResult.isValid(recoveryCode)) {
            throw new DomainException({
                code: DomainExceptionCode.BadRequest,
                message: `Recovery code is not valid`,
                extensions: [
                    { message: `Recovery code is not valid`, field: 'code' },
                ]
            })
        }
        const user = await this.usersRepository.findById(recoveryResult.userId);
        if(!user) {
            throw new DomainException({
                code: DomainExceptionCode.BadRequest,
                message: `User not found`,
                extensions: [
                    { message: `User not found`, field: 'userId' },
                ]
            })
        }
        const newPasswordHash: string = await this.cryptoService.createPasswordHash(newPassword);
        user.setPassword(newPasswordHash);
        recoveryResult.use(recoveryCode);
        await this.usersRepository.save(user);
        await this.passwordRecoveryRepository.save(recoveryResult);
    }
    async passwordRecovery(dto: UpdateUserInputDto): Promise<void> {
        const normalizedEmail = dto.email.toLowerCase();
        const user = await this.usersRepository.findByEmail(normalizedEmail)
        if (!user) {
            return;
        }
        const passwordRecovery = PasswordRecovery.createPasswordRecovery(user._id.toString());
        await this.passwordRecoveryRepository.save(passwordRecovery);
        const recoveryCode: string = passwordRecovery.passwordRecoveryCode;
        try {
            const result = this.emailService
                .sendPasswordRecoveryEmail(user.email, recoveryCode);
            console.log(`Password recovery email sent to: ${user.email}`);
        } catch(error) {
            console.error(`Failed to send password recovery email to ${user.email}:`, error);
        }
    }
    async resendEmail(dto: UpdateUserInputDto): Promise<void> {
        const normalizedEmail = dto.email.toLowerCase();
        const user = await this.usersRepository.findByEmail(normalizedEmail)
        if (!user) {
            throw new DomainException({
                code: DomainExceptionCode.BadRequest,
                message: `User with this email is not exists`,
                extensions: [
                    { message: `User with this email is not exists`, field: 'email' },
                ]
            })
        }
        if(user.emailConfirmation?.isConfirmed){
            throw new DomainException({
                code: DomainExceptionCode.BadRequest,
                message: `Email is already confirmed`,
                extensions: [
                    { message: `Email is already confirmed`, field: 'email' },
                ]
            })
        }
        const confirmationCode: string = randomUUID();
        try {
            await this.emailService.sendConfirmationEmail(user.email, confirmationCode);
            user.updateEmailConfirmationData(confirmationCode);
            await this.usersRepository.save(user);
        } catch (e) {
            console.error(`Failed to send confirmation email to ${user.email}:`, e);
        }
    }
}