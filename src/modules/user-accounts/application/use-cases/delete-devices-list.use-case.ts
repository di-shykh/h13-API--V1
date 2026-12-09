import {CommandHandler, ICommandHandler} from "@nestjs/cqrs";
import {DevicesRepository} from "../../infrastructure/devices.repository";

export class DeleteDevicesListCommand {
    constructor(
        public readonly userId: string,
        public readonly deviceId: string,
    ) {}
}

@CommandHandler(DeleteDevicesListCommand)
export class DeleteDevicesListHandler implements ICommandHandler<DeleteDevicesListCommand> {
    constructor(
        private devicesRepository: DevicesRepository,
    ) {}
    async execute(command: DeleteDevicesListCommand): Promise<void> {
        await this.devicesRepository.deleteDevicesList(command.userId, command.deviceId);
    }
}