import {TestConfigService} from "../../src/core/test-config.service";

export function generateBasicAuthToken(
    username?: string,
    password?: string,
): string {
    const config = TestConfigService.getInstance();
    const user = username ?? config?.get('ADMIN_USERNAME') ?? 'admin';
    const pass = password ?? config?.get('ADMIN_PASSWORD') ?? 'qwerty';
    const credentials = `${user}:${pass}`;
    return 'Basic ' + Buffer.from(credentials).toString('base64');
}
