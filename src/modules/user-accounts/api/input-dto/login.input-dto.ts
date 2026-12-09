import { IsNotEmpty, IsString } from 'class-validator';
import {Trim} from "../../../../core/decorators/transform/trim";

export class LoginInputDto {
    @IsNotEmpty({ message: 'loginOrEmail should not be empty' })
    @Trim()
    @IsString()
    loginOrEmail: string;

    @IsNotEmpty({ message: 'password should not be empty' })
    @Trim()
    @IsString()
    password: string;
}