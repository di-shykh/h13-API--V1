import {BadRequestException, Injectable} from "@nestjs/common";
import {AuthService} from "../../application/auth.service";
import {DomainException} from "../../../../core/exceptions/domain-exceptions";
import {DomainExceptionCode} from "../../../../core/exceptions/domain-exception-codes";
import {UserContextDto} from "../dto/user-context.dto";
import {PassportStrategy} from "@nestjs/passport";
import { Strategy } from 'passport-local';

@Injectable()
export class LocalStrategy extends PassportStrategy(Strategy){
    constructor(private authService: AuthService) {
        super({
            usernameField: 'loginOrEmail',
            passwordField: 'password',
            passReqToCallback: true,
        });
    }
    async validate(req: Request, loginOrEmail: string, password: string): Promise<UserContextDto> {
        if (!loginOrEmail || !password) {
            throw new BadRequestException({
                errorsMessages: [
                    {
                        message: 'loginOrEmail and password are required',
                        field: !loginOrEmail ? 'loginOrEmail' : 'password'
                    }
                ]
            });
        }
        const user = await this.authService.validateUser(loginOrEmail, password);
        if (!user) {
            throw new DomainException({
                code: DomainExceptionCode.Unauthorized,
                message: `Invalid loginOrEmail or password`,
                extensions: [
                    { message: `Invalid loginOrEmail or password`, field: 'loginOrEmail' },
                ]
            })
        }
        return user;
    }
}