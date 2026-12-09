import {InjectModel} from "@nestjs/mongoose";
import { Injectable, NotFoundException } from '@nestjs/common';
import {Device, DeviceDocument, type DeviceModelType} from "../domain/device.entity";

@Injectable()
export class DevicesRepository {
    constructor(@InjectModel(Device.name) private deviceModel: DeviceModelType) {
    }

    async save(device: Device): Promise<void> {
        const existing = await this.deviceModel.findById(device._id);
        if (existing) {
            await this.deviceModel.updateOne(
                {_id: device._id},
                {
                    $set: {
                        userId: device.userId,
                        deviceId: device.deviceId,
                        title: device.title,
                        ip: device.ip,
                        iat: device.iat,
                        lastActiveDate: device.lastActiveDate,
                        expiresAt: device.expiresAt,
                        refreshToken: device.refreshToken,
                    }
                }
            )
        } else {
            await this.deviceModel.create({
                userId: device.userId,
                deviceId: device.deviceId,
                title: device.title,
                ip: device.ip,
                iat: device.iat,
                lastActiveDate: device.lastActiveDate,
                expiresAt: device.expiresAt,
                refreshToken: device.refreshToken,
            });
        }
    }

    async deleteByDeviceId(deviceId: string) {
        return this.deviceModel.deleteOne({deviceId})
    }

    async deleteById(id: string) {
        return this.deviceModel.deleteOne({_id: id})
    }

    async findByDeviceId(deviceId: string): Promise<DeviceDocument | null> {
        const result = await this.deviceModel.findOne({deviceId});
        if (!result) {
            return null
        }
        return Device.restoreInstance(result) as DeviceDocument;
    }

    async deleteDevicesList(userId: string, deviceId: string) {
        return this.deviceModel.deleteMany({
            userId: userId,
            deviceId: {$ne: deviceId},
        })
    }

    async findByUserIdAndTitle(userId: string, title: string): Promise<DeviceDocument | null> {
        return this.deviceModel.findOne({userId, title});
    }

    async findByUserIdAndDeviceId(userId: string, deviceId: string): Promise<DeviceDocument | null> {
        return this.deviceModel.findOne({userId, deviceId});
    }
}