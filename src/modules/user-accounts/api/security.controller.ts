import {
    Body,
    Controller,
    Delete,
    Get,
    HttpCode,
    HttpStatus,
    Param,
    Post,
    Put,
    Query, UseGuards,
} from '@nestjs/common';
import { ParseObjectIdPipe } from '@nestjs/mongoose';
import { Types } from 'mongoose';
import {CommandBus} from "@nestjs/cqrs";
import { PaginatedViewDto } from '../../../core/dto/base.paginated.view-dto';
import { ApiParam } from '@nestjs/swagger';
import {Device} from "../domain/device.entity";
import {DeviceViewDto} from "./view-dto/device.view-dto";
import {SecurityDevicesQueryRepository} from "../infrastructure/query/securityDevices.query-repository";
import {ExtractUserFromRequest} from "../guards/decorators/param/extract-user-from-request.decorator";
import {UserContextDto} from "../guards/dto/user-context.dto";
import {RefreshTokenGuard} from "../guards/bearer/refresh-token.guard";
import {DeleteDevicesListCommand} from "../application/use-cases/delete-devices-list.use-case";
import {DomainException} from "../../../core/exceptions/domain-exceptions";
import {DomainExceptionCode} from "../../../core/exceptions/domain-exception-codes";
import {DeleteDeviceCommand} from "../application/use-cases/delete-device.use-case";

@Controller('security')
export class SecurityController {
    constructor(
        private securityDevicesQueryRepository: SecurityDevicesQueryRepository,
        private commandBus: CommandBus,
    ) {
        console.log('SecurityController created');
    }
    @Get('devices')
    @UseGuards(RefreshTokenGuard)
    async getAll(
        @ExtractUserFromRequest() user: UserContextDto,
    ): Promise<DeviceViewDto[]> {
        return this.securityDevicesQueryRepository.getDevicesByUserId(user.userId);
    }
    @Delete('devices')
    @UseGuards(RefreshTokenGuard)
    @HttpCode(HttpStatus.NO_CONTENT)
    async deleteDevices(
        @ExtractUserFromRequest() user: UserContextDto
    ): Promise<void> {
        await this.commandBus.execute(new DeleteDevicesListCommand(user.userId, user.deviceId!))
    }

    @ApiParam({ name: 'deviceId' })
    @Delete('devices/:deviceId')
    @UseGuards(RefreshTokenGuard)
    @HttpCode(HttpStatus.NO_CONTENT)
    async deleteDevice(
        @ExtractUserFromRequest() user: UserContextDto,
        @Param('deviceId') deviceId: string
        ): Promise<void> {
        await this.commandBus.execute(new DeleteDeviceCommand(user.userId,deviceId));
    }
}