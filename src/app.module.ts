import {configModule} from "./config/config";
import {DynamicModule, Module} from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import {MongooseModule} from "@nestjs/mongoose";
import {UserAccountsModule} from "./modules/user-accounts/userAccounts.module";
import {CoreModule} from "./core/core.module";
import { BloggersPlatformModule } from './modules/bloggers-platform/bloggers-platform.module';
import { TestingModule } from './modules/testing/testing.module';
import {APP_FILTER} from "@nestjs/core";
import {AllHttpExceptionsFilter} from "./core/exceptions/filters/all-exceptions.filter";
import {DomainHttpExceptionsFilter} from "./core/exceptions/filters/domain-exception.filters";
import {AppConfigModule} from "./config.module";
import {CqrsModule} from "@nestjs/cqrs";
import {ConfigModule, ConfigService} from "@nestjs/config";
import {CoreConfig} from "./core/core.config";
import {TypeOrmModule} from "@nestjs/typeorm";

@Module({
  imports: [
    configModule,
    AppConfigModule,
    // MongooseModule.forRootAsync({
    //   imports: [AppConfigModule],
    //   inject: [ConfigService],
    //   useFactory: (cs: ConfigService) => ({
    //     uri: cs.get<string>('MONGO_URI'),
    //   }),
    // }),
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) =>({
        type: 'postgres',
        host: configService.get<string>('DB_HOST'),
        port: configService.get<number>('DB_PORT'),
        username: configService.get<string>('DB_USERNAME'),
        password: configService.get<string>('DB_PASSWORD'),
        database: configService.get<string>('DB_NAME'),
        autoLoadEntities: true,
        synchronize: configService.get<boolean>('DB_AUTOSYNC'),
      })
    }),
    UserAccountsModule,
    BloggersPlatformModule,
    CqrsModule,
    CoreModule,
  ],
  controllers: [
    AppController
  ],
  providers: [
    AppService,
    {
      provide: APP_FILTER,
      useClass: DomainHttpExceptionsFilter,
    },
  ],
})
export class AppModule {
  static async forRoot(coreConfig: CoreConfig): Promise<DynamicModule> {
    return {
      module: AppModule,
      imports: [...(coreConfig.includeTestingModule ? [TestingModule] : [])],// Add dynamic modules here
    }
  }
}
