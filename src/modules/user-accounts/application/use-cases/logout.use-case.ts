import {CommandHandler, ICommandHandler} from "@nestjs/cqrs";
import {DevicesRepository} from "../../infrastructure/devices.repository";
import {DomainException} from "../../../../core/exceptions/domain-exceptions";
import {DomainExceptionCode} from "../../../../core/exceptions/domain-exception-codes";

export class LogoutCommand{
    constructor(
        public readonly userId: string,
        public readonly deviceId: string,
        public readonly refreshToken: string,
    ) {}
}

@CommandHandler(LogoutCommand)
export class LogoutHandler implements ICommandHandler<LogoutCommand> {
    constructor(
        private devicesRepository: DevicesRepository
    ) {}
    async execute(command: LogoutCommand): Promise<void> {
        const device = await this.devicesRepository.findByUserIdAndDeviceId(command.userId, command.deviceId);

        if (!device || device.refreshToken !== command.refreshToken) {
            throw new DomainException({
                code: DomainExceptionCode.Unauthorized,
                message: 'Invalid refresh token',
                extensions: [],
            });
        }
        await this.devicesRepository.deleteByDeviceId(command.deviceId);
    }
}