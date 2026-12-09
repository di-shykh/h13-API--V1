import {CommandHandler, ICommandHandler} from "@nestjs/cqrs";
import {DevicesRepository} from "../../infrastructure/devices.repository";
import {DomainException} from "../../../../core/exceptions/domain-exceptions";
import {DomainExceptionCode} from "../../../../core/exceptions/domain-exception-codes";

export class DeleteDeviceCommand {
    constructor(
        public readonly userId: string,
        public readonly deviceId: string,
    ) {}
}

@CommandHandler(DeleteDeviceCommand)
export class DeleteDeviceHandler implements ICommandHandler<DeleteDeviceCommand> {
    constructor(
        private devicesRepository: DevicesRepository,
    ) {}
    async execute(command: DeleteDeviceCommand): Promise<void> {
        const device = await this.devicesRepository.findByDeviceId(command.deviceId);
        if(!device) {
            throw new DomainException({
                code: DomainExceptionCode.NotFound,
                message: `Device is not found`,
                extensions: [
                    { message: `Device is not found`, field: 'deviceId' },
                ]
            });
        }
        if(!device.belongsToUser(command.userId)) {
            throw new DomainException({
                code: DomainExceptionCode.Forbidden,
                message: `This device does not belong to the user`,
                extensions: [
                    { message: `This device does not belong to the user`, field: 'userId' },
                ]
            });
        }
        await this.devicesRepository.deleteByDeviceId(command.deviceId);
    }
}