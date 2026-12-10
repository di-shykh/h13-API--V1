import {CommandHandler, ICommandHandler} from "@nestjs/cqrs";
import {DevicesRepository} from "../../infrastructure/devices.repository";
import {JwtService} from "@nestjs/jwt";
import {Device} from "../../domain/device.entity";

export class LoginUserCommand {
    constructor(
        public readonly userId: string,
        public readonly title: string,
        public readonly ip: string,
    ) {}
}

@CommandHandler(LoginUserCommand)
export class LoginUserHandler implements ICommandHandler<LoginUserCommand> {
    constructor(
        private devicesRepository: DevicesRepository,
        private jwtService: JwtService,
        ) {}
    async execute(command: LoginUserCommand): Promise<{accessToken: string, refreshToken: string}> {
        const existingDevice = await this.devicesRepository.findByUserIdAndTitle(command.userId, command.title);

        const deviceId: string = existingDevice ? existingDevice.deviceId : crypto.randomUUID();

        const accessToken = this.jwtService.sign({ userId: command.userId }, { expiresIn: '10s' });
        const refreshToken = this.jwtService.sign({ userId: command.userId, deviceId }, { expiresIn: '20s' });

        const decoded = this.jwtService.decode(refreshToken) as {iat: number};
        const issuedAt = new Date(decoded.iat * 1000).toISOString();

        if(existingDevice) {
            existingDevice.updateRefreshToken(refreshToken, issuedAt, command.ip);
            await this.devicesRepository.save(existingDevice);
        }
        else {
            const deviceDto = {
                userId: command.userId,
                deviceId,
                title: command.title,
                ip: command.ip,
                iat: decoded.iat,
                refreshToken,
            };
            const device = Device.createInstance(deviceDto);
            await this.devicesRepository.save(device);
        }

        return { accessToken, refreshToken };
    }
}