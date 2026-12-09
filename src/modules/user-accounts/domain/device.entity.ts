import {Prop, Schema, SchemaFactory} from '@nestjs/mongoose';
import {addHours} from "date-fns";
import {DomainException} from "../../../core/exceptions/domain-exceptions";
import {DomainExceptionCode} from "../../../core/exceptions/domain-exception-codes";
import {HydratedDocument, Model, Types} from 'mongoose';
import {CreateUserDomainDto} from "./dto/create-user.domain.dto";
import {User} from "./user.entity";
import {CreateDeviceDomainDto} from "./dto/create-device.domain.dto";

@Schema({ timestamps: true })
export class Device{
    /**
     * id (must be uniq)
     * @type {ObjectId}
     * @required
     */
    @Prop({ type: Types.ObjectId, default: () => new Types.ObjectId() })
    _id: Types.ObjectId;

    /**
     * UserId (must be uniq)
     * @type {string}
     * @required
     */
    @Prop({ type: String, required: true })
    userId: string;

    /**
     * DeviceId (must be uniq)
     * @type {string}
     * @required
     */
    @Prop({ type: String, required: true })
    deviceId: string;

    /**
     * Device name
     * @type {string}
     * @required
     */
    @Prop({ type: String, required: true })
    title: string;

    /**
     * Ip address
     * @type {string}
     * @required
     */
    @Prop({ type: String, required: true })
    ip: string;

    /**
     * Creation timestamp
     * Explicitly defined despite timestamps: true
     * properties without @Prop for typescript so that they are in the class instance (or in instance methods)
     * @type {Date}
     */
    iat: Date;

    /**
     * Date of the last generating of refresh/access tokens
     * @type {string}
     * @required
     */
    @Prop({ type: String, required: true })
    lastActiveDate: string;

    /**
     * Date of expires
     * @type {date}
     * @required
     */
    @Prop({ type: Date, required: true })
    expiresAt: Date;

    @Prop({ type: String, required: false })
    refreshToken: string;

    /**
     * Virtual property to get the stringified ObjectId
     * @returns {string} The string representation of the ID
     */
    get id(){
        return this._id?.toString() || '';
    }

    /**
     * Factory method to create a User instance
     * @param {CreateUserDto} dto - The data transfer object for user creation
     * @returns {UserDocument} The created user document
     * DDD started: как создать сущность, чтобы она не нарушала бизнес-правила? Делегируем это создание статическому методу
     */

    constructor() {}

    static createInstance (dto: CreateDeviceDomainDto): DeviceDocument {
        const device = new this();
        const iat = new Date(dto.iat*1000);
        const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

        device.userId = dto.userId;
        device.deviceId = dto.deviceId;
        device.title = dto.title;
        device.ip = dto.ip;
        device.iat = iat;
        device.lastActiveDate = iat.toISOString();
        device.expiresAt = expiresAt;
        device.refreshToken = dto.refreshToken;

        return device as DeviceDocument;
    }
    static restoreInstance (dto: DeviceDocument): Device {
        const objectId = new Types.ObjectId(dto._id);

        const device = new Device();

        device._id = objectId;
        device.userId = dto.userId;
        device.deviceId = dto.deviceId;
        device.title = dto.title;
        device.ip = dto.ip;
        device.iat = dto.iat;
        device.lastActiveDate = dto.lastActiveDate;
        device.expiresAt = dto.expiresAt;
        device.refreshToken = dto.refreshToken;

        return device;
    }
    isExpired():boolean {
        if(!this.expiresAt) return true;
        return new Date() > this.expiresAt;
    }
    updateRefreshToken(newRefreshToken: string, newLastActiveDate: string, newIp: string):void {
        if(this.isExpired()){
            throw new DomainException({
                code: DomainExceptionCode.Unauthorized,
                message: 'Session expired',
                extensions: [],
            });
        }
        this.refreshToken = newRefreshToken;
        this.lastActiveDate = newLastActiveDate;
        this.ip = newIp;
    }
    belongsToUser(userId:string): boolean{
        return userId === this.userId;
    }
}
export const DeviceSchema = SchemaFactory.createForClass(Device);
// Виртуальное поле id (на случай, если нужно)
DeviceSchema.virtual('id').get(function() {
    return this._id.toString();
});
//регистрирует методы сущности в схеме
DeviceSchema.loadClass(Device);

//Типизация документа
export type DeviceDocument = HydratedDocument<Device>;

//Типизация модели + статические методы
export type DeviceModelType = Model<Device> & typeof Device;
