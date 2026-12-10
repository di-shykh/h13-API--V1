import {CommandHandler, ICommandHandler} from "@nestjs/cqrs";
import {JwtService} from "@nestjs/jwt";
import {DevicesRepository} from "../../infrastructure/devices.repository";
import {DomainException} from "../../../../core/exceptions/domain-exceptions";
import {DomainExceptionCode} from "../../../../core/exceptions/domain-exception-codes";

export class RefreshTokenCommand {
    constructor(
        public readonly userId: string,
        public readonly deviceId: string,
        public readonly title: string,
        public readonly ip: string,
        public readonly oldRefreshToken: string,
    ) {}
}

@CommandHandler(RefreshTokenCommand)
export class RefreshTokensHandler implements ICommandHandler<RefreshTokenCommand> {
    constructor(
        private devicesRepository: DevicesRepository,
        private jwtService: JwtService,
    ) {}
    async execute(command: RefreshTokenCommand): Promise<{accessToken: string, refreshToken: string}> {
        const existingDevice = await this.devicesRepository.findByUserIdAndDeviceId(command.userId, command.deviceId);
        if(!existingDevice || existingDevice.refreshToken !== command.oldRefreshToken) {
            throw new DomainException({
                code: DomainExceptionCode.Unauthorized, // Или твой код для просроченной сессии
                message: 'Invalid refresh token',
                extensions: [],
            });
        }
        const accessToken = this.jwtService.sign({ userId: command.userId }, { expiresIn: '10s' });
        const refreshToken = this.jwtService.sign({ userId: command.userId, deviceId: command.deviceId }, { expiresIn: '20s' });

        const decoded = this.jwtService.decode(refreshToken) as {iat: number};
        const issuedAt = new Date(decoded.iat * 1000).toISOString();

        existingDevice.updateRefreshToken(refreshToken, issuedAt, command.ip);
        await this.devicesRepository.save(existingDevice);

        return { accessToken, refreshToken };
    }
}