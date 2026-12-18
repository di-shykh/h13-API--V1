import {User, UserDocument, type UserModelType} from "../domain/user.entity";
import { Injectable } from '@nestjs/common';
import {Types} from "mongoose";
import {DomainException} from "../../../core/exceptions/domain-exceptions";
import {DomainExceptionCode} from "../../../core/exceptions/domain-exception-codes";
import {InjectDataSource} from "@nestjs/typeorm";
import {DataSource} from "typeorm";

@Injectable()
export class UsersRepository {
    constructor(@InjectDataSource() private readonly dataSource: DataSource) {}
    async findById(id: string): Promise<User | null> {

        const [row] = await this.dataSource.query(
    `SELECT 
                u.id,
                u.login,
                u.password_hash,
                u.email,
                u.email_confirmation,
                u.created_at,
                u.updated_at,
                u.deleted_at
            FROM users u 
            WHERE u.id = $1 AND "deleted_at" IS NULL
            LIMIT 1
           `,
            [id]
        )
        if(!row) return null;
        return {
            id: row.id,
            login: row.login,
            passwordHash: row.password_hash,
            email: row.email,
            emailConfirmation: row.email_confirmation,
            createdAt: row.created_at,
            updatedAt: row.updated_at,
            deletedAt: row.deleted_at
        } as User;
    }
    async findByLogin(login: string): Promise<User | null> {
        const [row] = await this.dataSource.query(
            `SELECT 
                u.id,
                u.login,
                u.password_hash,
                u.email,
                u.email_confirmation,
                u.created_at,
                u.updated_at,
                u.deleted_at
            FROM users u 
            WHERE u.login = $1 AND "deleted_at" IS NULL
            LIMIT 1
           `,
            [login]
        )
        if(!row) return null;
        return {
            id: row.id,
            login: row.login,
            passwordHash: row.password_hash,
            email: row.email,
            emailConfirmation: row.email_confirmation,
            createdAt: row.created_at,
            updatedAt: row.updated_at,
            deletedAt: row.deleted_at
        } as User;
    }
    async findByEmail(email: string): Promise<User | null> {
        const [row] = await this.dataSource.query(
            `SELECT 
                u.id,
                u.login,
                u.password_hash,
                u.email,
                u.email_confirmation,
                u.created_at,
                u.updated_at,
                u.deleted_at
            FROM users u 
            WHERE u.email = $1 AND "deleted_at" IS NULL
            LIMIT 1
           `,
            [email]
        )
        if(!row) return null;
        return {
            id: row.id,
            login: row.login,
            passwordHash: row.password_hash,
            email: row.email,
            emailConfirmation: row.email_confirmation,
            createdAt: row.created_at,
            updatedAt: row.updated_at,
            deletedAt: row.deleted_at
        } as User;
    }
    // async save(user: UserDocument): Promise<void> {
    //     await user.save();
    // }
    async create(user: User): Promise<void> {
        await this.dataSource.query(
            `INSERT INTO users (
                   u.id,
                   u.login,
                   u.password_hash,
                   u.email,
                   u.email_confirmation,
                   u.created_at,
                   u.deleted_at
            )
            VALUES ($1, $2, $3, $4, $5, $6, $7)`,
            [
                user.id,
                user.login,
                user.passwordHash,
                user.email,
                user.emailConfirmation,
                user.createdAt,
                user.deletedAt ?? null,
            ]
        )
    }
    async update(user: User): Promise<void> {
        await this.dataSource.query(
    `UPDATE users
            SET login = $1,
                password_hash = $2,
                email = $3,
                email_confirmation = $4,
                deleted_at = $5,
            WHERE u.id = $6 AND "deleted_at" IS NULL
            `,
            [
                user.login,
                user.passwordHash,
                user.email,
                user.emailConfirmation,
                user.deletedAt ?? null,
                user.id,
            ]
        );
    }
    async findOrNotFoundFail(id: string): Promise<User> {
        const user = await this.findById(id);
        if (!user) {
            throw new DomainException({
                code: DomainExceptionCode.NotFound,
                message: `User not found`,
                extensions: [
                    { message: `User not found`, field: 'userId' },
                ]
            })
        }
        return user;
    }
    async findByLoginOrEmail(loginOrEmail: string): Promise<User|null> {
        const normalizedLoginOrEmail = loginOrEmail.trim();
        const [row] = await this.dataSource.query(
            `SELECT 
                u.id,
                u.login,
                u.password_hash,
                u.email,
                u.email_confirmation,
                u.created_at,
                u.updated_at,
                u.deleted_at
            FROM users u 
            WHERE (u.email = $1 OR u.login = $2) AND "deleted_at" IS NULL
            LIMIT 1
           `,
            [normalizedLoginOrEmail, normalizedLoginOrEmail]
        )
        if(!row) return null;
        return {
            id: row.id,
            login: row.login,
            passwordHash: row.password_hash,
            email: row.email,
            emailConfirmation: row.email_confirmation,
            createdAt: row.created_at,
            updatedAt: row.updated_at,
            deletedAt: row.deleted_at
        } as User;
    }
    async findByConfirmationCode(code: string): Promise<User | null> {
        //return this.userModel.findOne({"emailConfirmation.confirmationCode": code})
        const [row] = await this.dataSource.query(
            `SELECT
                 id,
                 login,
                 password_hash,
                 email,
                 is_email_confirmed,
                 email_confirmation_code,
                 email_confirmation_expiration,
                 created_at,
                 updated_at,
                 deleted_at
            FROM users 
            WHERE email_confirmation_code = $1 AND "deleted_at" IS NULL
            LIMIT 1
           `,
            [code]
        )
        if(!row) return null;
        return {
            id: row.id,
            login: row.login,
            passwordHash: row.password_hash,
            email: row.email,
            emailConfirmation: row.email_confirmation,
            createdAt: row.created_at,
            updatedAt: row.updated_at,
            deletedAt: row.deleted_at
        } as User;
    }
    async loginIsExist(login: string): Promise<boolean> {
        return !!(await this.userModel.countDocuments({ login: login }));
    }
}