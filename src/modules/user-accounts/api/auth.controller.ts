import {
    Body,
    Controller,
    Post,
    UseGuards,
    Get,
    HttpCode,
    HttpStatus,
    Res, Req, Ip,
} from '@nestjs/common';
import type { Response } from 'express';
import {CreateUserInputDto} from "./input-dto/users.input-dto";
import { ApiBearerAuth, ApiBody } from '@nestjs/swagger';
import {UserContextDto} from "../guards/dto/user-context.dto";
import {ExtractUserFromRequest} from "../guards/decorators/param/extract-user-from-request.decorator";
import {JwtAuthGuard} from "../guards/bearer/jwt-auth.guard";
import {MeViewDto} from "./view-dto/user.view-dto";
import {AuthQueryRepository} from "../infrastructure/query/auth.query-repository";
import {RateLimitGuard} from "../guards/rate-limit/rate-limit.guard";
import {UpdateUserInputDto} from "./input-dto/update-user.input-dto";
import {ConfirmationCodeInputDto} from "../dto/confirmation-code.input-dto";
import {NewPasswordInputDto} from "./input-dto/new-password.input-dto";
import {RegisterUserCommand} from "../application/use-cases/register-user.use-case";
import {CommandBus} from "@nestjs/cqrs";
import {RefreshTokenGuard} from "../guards/bearer/refresh-token.guard";
import {Cookies} from "../../../core/decorators/cookies.decorator";
import {LocalAuthWithValidationGuard} from "../guards/local/local-auth-with-validation.guard";
import {LoginUserCommand} from "../application/use-cases/login-user.use-case";
import {RefreshTokenCommand} from "../application/use-cases/refresh-token.use-case";
import {LogoutCommand} from "../application/use-cases/logout.use-case";
import {ConfirmUserRegistrationCommand} from "../application/use-cases/confirm-user-registration.use-case";
import {CreateNewPasswordCommand} from "../application/use-cases/new-password.use-case";
import {PasswordRecoveryCommand} from "../application/use-cases/password-recovery.use-case";
import {ResendEmailCommand} from "../application/use-cases/resend-email.use-case";

@Controller('auth')
export class AuthController {
    constructor(
        private authQueryRepository: AuthQueryRepository,
        private commandBus: CommandBus,
    ) {}
    @Post('registration')
    @HttpCode(HttpStatus.NO_CONTENT)
    @UseGuards(RateLimitGuard)
    registration(@Body() body: CreateUserInputDto): Promise<void> {
        return this.commandBus.execute(new RegisterUserCommand(body));
    }

    @Post('login')
    @HttpCode(HttpStatus.OK)
    @UseGuards(RateLimitGuard, LocalAuthWithValidationGuard)
    //swagger doc
    @ApiBody({
        schema: {
            type: 'object',
            properties: {
                loginOrEmail: { type: 'string', example: 'login123' },
                password: { type: 'string', example: 'superpassword' },
            },
        },
    })
    async login(
        @ExtractUserFromRequest() user: UserContextDto,
        @Req() req: Request,
        @Ip() ip: string,
        @Res({ passthrough: true }) res: Response,
    ): Promise<{accessToken: string}> {
        const title = req.headers['user-agent'] || 'Unknown Device';
        const clientIp = ip || 'Unknown IP';
        const { accessToken, refreshToken } = await this.commandBus.execute( new LoginUserCommand (user.userId, title, clientIp));
        res.cookie('refreshToken', refreshToken,
            {
                httpOnly: true,
                secure: true,
                sameSite: 'strict',
                maxAge: 20 * 1000,
            });
        return { accessToken };
    }

    @Post('refresh-token')
    @HttpCode(HttpStatus.OK)
    @UseGuards(RefreshTokenGuard)
    async refreshToken(
        @ExtractUserFromRequest() user: UserContextDto,
        @Req() req: Request,
        @Ip() ip: string,
        @Cookies('refreshToken') oldRefreshToken: string,
        @Res({ passthrough: true }) res: Response,
    ): Promise<{accessToken: string}> {
        const title = req.headers['user-agent'] || 'Unknown Device';
        const clientIp = ip || 'Unknown IP';
        const { accessToken, refreshToken } = await this.commandBus.execute(new RefreshTokenCommand(user.userId, user.deviceId!, title, clientIp, oldRefreshToken));
        res.cookie('refreshToken', refreshToken,
            {
                httpOnly: true,
                secure: true,
                sameSite: 'strict',
                maxAge: 20 * 1000,
            });
        return { accessToken };
    }

    @Post('logout')
    @HttpCode(HttpStatus.NO_CONTENT)
    @UseGuards(RefreshTokenGuard)
    async logout(
        @ExtractUserFromRequest() user: UserContextDto,
        @Req() req: Request,
        @Cookies('refreshToken') refreshToken: string,
        @Res({ passthrough: true }) res: Response,
    ): Promise<void> {
        await this.commandBus.execute(new LogoutCommand(user.userId, user.deviceId!, refreshToken));
        res.clearCookie('refreshToken');
    }

    @ApiBearerAuth()
    @Get('me')
    @UseGuards(JwtAuthGuard)
    me(@ExtractUserFromRequest() user: UserContextDto): Promise<MeViewDto> {
        return this.authQueryRepository.me(user.userId);
    }

    @Post('registration-confirmation')
    @HttpCode(HttpStatus.NO_CONTENT)
    @UseGuards(RateLimitGuard)
    registrationConfirmation(@Body() dto: ConfirmationCodeInputDto): Promise<void> {
        return this.commandBus.execute(new ConfirmUserRegistrationCommand(dto.code));
    }

    @Post('new-password')
    @HttpCode(HttpStatus.NO_CONTENT)
    @UseGuards(RateLimitGuard)
    newPassword(@Body() dto: NewPasswordInputDto): Promise<void> {
        return this.commandBus.execute(new CreateNewPasswordCommand(dto.newPassword, dto.recoveryCode));
    }

    @Post('password-recovery')
    @HttpCode(HttpStatus.NO_CONTENT)
    @UseGuards(RateLimitGuard)
    passwordRecovery(@Body() dto: UpdateUserInputDto): Promise<void> {
        return this.commandBus.execute(new PasswordRecoveryCommand(dto));
    }
    @Post('registration-email-resending')
    @HttpCode(HttpStatus.NO_CONTENT)
    @UseGuards(RateLimitGuard)
    registrationEmailResending(@Body() dto: UpdateUserInputDto) {
       return this.commandBus.execute(new ResendEmailCommand(dto));
    }
}
