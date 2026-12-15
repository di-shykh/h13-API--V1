import {Test, TestingModuleBuilder} from "@nestjs/testing";
import {AppModule} from "../../src/app.module";
import {pipesSetup} from "../../src/setup/pipes.setup";
import {INestApplication} from "@nestjs/common";
import {getConnectionToken} from "@nestjs/mongoose";
import cookieParser from 'cookie-parser';
import {ConfigService} from "@nestjs/config";
import {TestConfigService} from "../../src/core/test-config.service";

export const initApp = async (builders?: ((builder: TestingModuleBuilder) => TestingModuleBuilder)[]) => {
    let builder = Test.createTestingModule({ imports: [AppModule] });
    if (builders) {
        for (const fn of builders) {
            builder = fn(builder);
        }
    }
    const moduleFixture = await builder.compile();
    const app = moduleFixture.createNestApplication();
    app.use(cookieParser());
    pipesSetup(app);
    await app.init();

    const configService = app.get(ConfigService);
    new TestConfigService(configService);
    return app;
}
export const clearDatabase = async (app: INestApplication) => {
    const connection  = app.get(getConnectionToken());
    const collections = connection.collections;
    for (const key in collections) {
        await collections[key].deleteMany({});
    }
}