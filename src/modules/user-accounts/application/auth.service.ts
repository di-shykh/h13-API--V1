import { Injectable } from '@nestjs/common';
import {UsersRepository} from "../infrastructure/users.repository";
import {CryptoService} from "./crypto.service";
import { UserContextDto } from '../guards/dto/user-context.dto';

@Injectable()
export class AuthService {
    constructor(
        private usersRepository: UsersRepository,
        private cryptoService: CryptoService,
    ) {}
    async validateUser(loginOrEmail: string, password: string): Promise<UserContextDto | null> {
        const user = await this.usersRepository.findByLoginOrEmail(loginOrEmail)
        if (!user) {
            return null;
        }
        const isPasswordValid = await this.cryptoService.checkPassword(password, user.passwordHash)
        if (!isPasswordValid) {
            return null;
        }
        return {userId: user._id.toString()};
    }
}