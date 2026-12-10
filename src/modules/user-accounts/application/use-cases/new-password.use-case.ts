import {CommandHandler, ICommandHandler} from "@nestjs/cqrs";
import {UsersRepository} from "../../infrastructure/users.repository";
import {PasswordRecoveryRepository} from "../../infrastructure/password-recovery.repository";
import {CryptoService} from "../crypto.service";
import {DomainException} from "../../../../core/exceptions/domain-exceptions";
import {DomainExceptionCode} from "../../../../core/exceptions/domain-exception-codes";

export class CreateNewPasswordCommand {
    constructor(
        public readonly newPassword: string,
        public readonly recoveryCode: string,
    ) {}
}

@CommandHandler(CreateNewPasswordCommand)
export class CreateNewPasswordHandler implements ICommandHandler<CreateNewPasswordCommand> {
    constructor(
        private usersRepository: UsersRepository,
        private passwordRecoveryRepository: PasswordRecoveryRepository,
        private cryptoService: CryptoService,
    ) {}
    async execute(command: CreateNewPasswordCommand): Promise<void> {
        const recoveryResult = await this.passwordRecoveryRepository.findByCode(command.recoveryCode);
        if (!recoveryResult) {
            throw new DomainException({
                code: DomainExceptionCode.BadRequest,
                message: `Code does not exist`,
                extensions: [
                    { message: `Code does not exist`, field: 'code' },
                ]
            })
        }
        if(!recoveryResult.isValid(command.recoveryCode)) {
            throw new DomainException({
                code: DomainExceptionCode.BadRequest,
                message: `Recovery code is not valid`,
                extensions: [
                    { message: `Recovery code is not valid`, field: 'code' },
                ]
            })
        }
        const user = await this.usersRepository.findById(recoveryResult.userId);
        if(!user) {
            throw new DomainException({
                code: DomainExceptionCode.BadRequest,
                message: `User not found`,
                extensions: [
                    { message: `User not found`, field: 'userId' },
                ]
            })
        }
        const newPasswordHash: string = await this.cryptoService.createPasswordHash(command.newPassword);
        user.setPassword(newPasswordHash);
        recoveryResult.use(command.recoveryCode);
        await this.usersRepository.save(user);
        await this.passwordRecoveryRepository.save(recoveryResult);
    }
}