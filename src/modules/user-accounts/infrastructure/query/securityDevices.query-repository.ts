import {Injectable} from "@nestjs/common";
import {Device, type DeviceModelType} from "../../domain/device.entity";
import {InjectModel} from "@nestjs/mongoose";
import {DeviceViewDto} from "../../api/view-dto/device.view-dto";

@Injectable()
export class SecurityDevicesQueryRepository {
    constructor(
        @InjectModel(Device.name)
        private DeviceModel: DeviceModelType,
    ) {}

    async getDevice(deviceId: string, userId: string): Promise<DeviceViewDto|null> {
        const session = await this.DeviceModel.findOne(
            { deviceId, userId }
        );
        if(!session) {
            return null;
        }
       return  DeviceViewDto.mapToView(session)
    }
    async getDevicesByUserId(userId: string): Promise<DeviceViewDto[]> {
        const devices = await this.DeviceModel.find({userId});
        return devices.map(device => {return DeviceViewDto.mapToView(device);});
    }
}