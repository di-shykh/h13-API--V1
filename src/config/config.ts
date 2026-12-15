import { ConfigModule } from '@nestjs/config';
import * as path from 'path';

export const configModule = ConfigModule.forRoot({
    isGlobal: true,
    envFilePath: [
        path.join(__dirname, '.env', `.env.${process.env.NODE_ENV}.local`),
        path.join(__dirname, 'env', `.env.${process.env.NODE_ENV}`),
        path.join(__dirname, 'env', '.env'),
        path.join(__dirname, 'env', '.env.production'),
    ].filter(Boolean),
});