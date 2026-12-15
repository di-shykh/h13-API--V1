import * as dns from 'dns';
import {CoreConfig} from "./core/core.config";

// Принудительно задаем публичные DNS-серверы
dns.setServers(['8.8.8.8', '1.1.1.1']);

import { NestFactory } from '@nestjs/core';
import {appSetup} from "./setup/app.setup";
import {initAppModule} from "./init-app-module";

async function bootstrap() {
  const DynamicAppModule = await initAppModule();
  const app = await NestFactory.create(DynamicAppModule);
  const coreConfig = app.get<CoreConfig>(CoreConfig);
  appSetup(app, coreConfig.isSwaggerEnabled); //глобальные настройки приложения

  const PORT = coreConfig.port;

  await app.listen(PORT, () => {
    console.log('Server is running on port ' + PORT);
  });
}
bootstrap();
