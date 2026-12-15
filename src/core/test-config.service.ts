import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class TestConfigService {
    private static instance: TestConfigService;
    private configService: ConfigService;

    constructor(configService: ConfigService) {
        this.configService = configService;
        TestConfigService.instance = this;
    }

    static getInstance(): TestConfigService {
        return TestConfigService.instance;
    }

    get(key: string): string | undefined {
        return this.configService.get<string>(key);
    }
}