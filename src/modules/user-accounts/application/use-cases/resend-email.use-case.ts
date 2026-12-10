import {CommandHandler, ICommandHandler} from "@nestjs/cqrs";
import {UpdateUserInputDto} from "../../api/input-dto/update-user.input-dto";
import {UsersRepository} from "../../infrastructure/users.repository";
import {EmailService} from "../../../notifications/email.service";
import {DomainException} from "../../../../core/exceptions/domain-exceptions";
import {DomainExceptionCode} from "../../../../core/exceptions/domain-exception-codes";
import {randomUUID} from "crypto";

export class ResendEmailCommand {
    constructor(
        public  readonly dto: UpdateUserInputDto,
    ) {}
}

@CommandHandler(ResendEmailCommand)
export class ResendEmailCommandHandler implements ICommandHandler<ResendEmailCommand> {
    constructor(
        private usersRepository: UsersRepository,
        private emailService: EmailService,
    ) {}
    async execute(command: ResendEmailCommand): Promise<void> {
        const normalizedEmail = command.dto.email.toLowerCase();
        const user = await this.usersRepository.findByEmail(normalizedEmail)
        if (!user) {
            throw new DomainException({
                code: DomainExceptionCode.BadRequest,
                message: `User with this email is not exists`,
                extensions: [
                    { message: `User with this email is not exists`, field: 'email' },
                ]
            })
        }
        if(user.emailConfirmation?.isConfirmed){
            throw new DomainException({
                code: DomainExceptionCode.BadRequest,
                message: `Email is already confirmed`,
                extensions: [
                    { message: `Email is already confirmed`, field: 'email' },
                ]
            })
        }
        const confirmationCode: string = randomUUID();
        try {
            await this.emailService.sendConfirmationEmail(user.email, confirmationCode);
            user.updateEmailConfirmationData(confirmationCode);
            await this.usersRepository.save(user);
        } catch (e) {
            console.error(`Failed to send confirmation email to ${user.email}:`, e);
        }
    }
}