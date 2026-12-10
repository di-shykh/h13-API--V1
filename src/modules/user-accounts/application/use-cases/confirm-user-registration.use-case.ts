import {CommandHandler, ICommandHandler} from "@nestjs/cqrs";
import {UsersRepository} from "../../infrastructure/users.repository";
import {DomainException} from "../../../../core/exceptions/domain-exceptions";
import {DomainExceptionCode} from "../../../../core/exceptions/domain-exception-codes";

export class ConfirmUserRegistrationCommand {
    constructor(
        public readonly code: string,
    ) {}
}

@CommandHandler(ConfirmUserRegistrationCommand)
export class ConfirmUserRegistrationHandler implements ICommandHandler<ConfirmUserRegistrationCommand> {
    constructor(
        private usersRepository: UsersRepository,
    ) {}
    async execute(command: ConfirmUserRegistrationCommand): Promise<void> {
        if(!command.code || command.code.length !== 36) {
            throw new DomainException({
                code: DomainExceptionCode.BadRequest,
                message: `Invalid confirmation code format`,
                extensions: [
                    { message: `Invalid confirmation code format`, field: 'code' },
                ]
            })
        }
        const user = await this.usersRepository.findByConfirmationCode(command.code)
        if (!user) {
            throw new DomainException({
                code: DomainExceptionCode.BadRequest,
                message: `Code does not exist`,
                extensions: [
                    { message: `Code does not exist`, field: 'code' },
                ]
            })
        }
        user.confirmEmail(command.code);
        await this.usersRepository.save(user);
    }
}