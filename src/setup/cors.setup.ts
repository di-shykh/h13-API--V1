import { INestApplication } from '@nestjs/common';
import cookieParser from 'cookie-parser';

export function corsSetup(app: INestApplication): void {
    app.use(cookieParser());

    app.enableCors({
        origin: true,
        credentials: true,
    });
}