import {CommandHandler, ICommandHandler} from "@nestjs/cqrs";
import {UpdateUserInputDto} from "../../api/input-dto/update-user.input-dto";
import {PasswordRecoveryRepository} from "../../infrastructure/password-recovery.repository";
import {EmailService} from "../../../notifications/email.service";
import {UsersRepository} from "../../infrastructure/users.repository";
import {PasswordRecovery} from "../../domain/password-recovery.entity";

export class PasswordRecoveryCommand {
    constructor(
        public readonly dto: UpdateUserInputDto,
    ) {}
}

@CommandHandler(PasswordRecoveryCommand)
export class PasswordRecoveryCommandHandler implements ICommandHandler<PasswordRecoveryCommand> {
    constructor(
        private usersRepository: UsersRepository,
        private passwordRecoveryRepository: PasswordRecoveryRepository,
        private emailService: EmailService,
    ) {}
    async execute(command: PasswordRecoveryCommand): Promise<void> {
        const normalizedEmail = command.dto.email.toLowerCase();
        const user = await this.usersRepository.findByEmail(normalizedEmail)
        if (!user) {
            return;
        }
        const passwordRecovery = PasswordRecovery.createPasswordRecovery(user._id.toString());
        await this.passwordRecoveryRepository.save(passwordRecovery);
        const recoveryCode: string = passwordRecovery.passwordRecoveryCode;
        try {
            const result = this.emailService
                .sendPasswordRecoveryEmail(user.email, recoveryCode);
            console.log(`Password recovery email sent to: ${user.email}`);
        } catch(error) {
            console.error(`Failed to send password recovery email to ${user.email}:`, error);
        }
    }
}