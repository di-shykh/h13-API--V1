import {User} from "../../domain/user.entity";
import {UserViewDto} from "../../api/view-dto/user.view-dto";
import { Injectable, NotFoundException } from '@nestjs/common';
import {GetUsersQueryParams} from "../../api/input-dto/get-users-query-params.input-dto";
import {PaginatedViewDto} from "../../../../core/dto/base.paginated.view-dto";
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';

@Injectable()
export class UsersQueryRepository {
    constructor(
        @InjectDataSource() private readonly dataSource: DataSource,
        ) {}
    async getByIdOrNotFoundFail(id: string): Promise<UserViewDto> {

        const [user] = await this.dataSource.query(
        `SELECT 
                    u.id,
                    u.login,
                    u.email,
                    u.created_at
                FROM users u 
                WHERE u.id = $1 AND "deleted_at" IS NULL
                LIMIT 1
            `,
            [id],
        );
        if (!user) {
            throw new NotFoundException('User not found');
        }
        return UserViewDto.mapToView({
            _id: user.id,
            login: user.login,
            email: user.email,
            createdAt: user.created_at,
        } as User);
    }
    async getAll(
        query: GetUsersQueryParams
    ): Promise<PaginatedViewDto<UserViewDto[]>> {
        const SORT_COLUMNS: Record<string, string> = {
            createdAt: 'created_at',
            login: 'login',
            email: 'email',
        };
        function normalizeSortDirection(dir?: string): 'ASC' | 'DESC' {
            return dir?.toLowerCase() === 'asc' ? 'ASC' : 'DESC';
        }
        const params: any[] = [];
        const conditions: string[] = ['deleted_at IS NULL'];

        const orParts: string[] = [];
        if(query.searchLoginTerm) {
            params.push(`%${query.searchLoginTerm}%`);
            orParts.push(`login ILIKE $${params.length}`);
        }
        if(query.searchEmailTerm){
            params.push(`%${query.searchEmailTerm}%`);
            orParts.push(`email ILIKE $${params.length}`);
        }
        if(orParts.length > 0){
            conditions.push(`(${orParts.join(' OR ')})`);
        }

        const whereSql = `WHERE ${conditions.join(' AND ')}`;

        const sortColumn = SORT_COLUMNS[query.sortBy] ?? 'created_at';
        const sortDirection = normalizeSortDirection(query.sortDirection);

        const skip = query.calculateSkip();
        params.push(query.pageSize);
        const limitParam = params.length;
        params.push(skip);
        const offsetParam = params.length;

        const userRows = await this.dataSource.query(
            `
                SELECT id, login,email, created_at 
                FROM users 
                ${whereSql}
                ORDER BY ${sortColumn} ${sortDirection}
                LIMIT $${limitParam} OFFSET $${offsetParam}
            `,
            params,
        );

        const countParams = params.slice(0, params.length - 2);
        const countRows = await this.dataSource.query(
            `SELECT COUNT(*)::int AS count FROM users ${whereSql}`,
            countParams,
        );
        const totalCount: number = countRows[0].count;

        const items: UserViewDto[] = userRows.map(row => ({
            id: row.id,
            login: row.login,
            email: row.email,
            createdAt: row.created_at
        }))

        return PaginatedViewDto.mapToView({
            items,
            totalCount,
            page: query.pageNumber,
            size: query.pageSize
        });
    }
}