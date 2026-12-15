import { pipesSetup } from './pipes.setup';
import { INestApplication } from '@nestjs/common';
import { globalPrefixSetup } from './global-prefix.setup';
import { swaggerSetup } from './swagger.setup';
import {corsSetup} from "./cors.setup";
import {ConfigService} from "@nestjs/config";
import {AllHttpExceptionsFilter} from "../core/exceptions/filters/all-exceptions.filter";

export function appSetup(app: INestApplication, isSwaggerEnabled: boolean) {
    const configService = app.get(ConfigService);
    const isProduction = configService.get<string>('NODE_ENV') === 'production';
    app.useGlobalFilters(new AllHttpExceptionsFilter(isProduction));
    corsSetup(app);
    pipesSetup(app);
    globalPrefixSetup(app);
    swaggerSetup(app, isSwaggerEnabled);
}
