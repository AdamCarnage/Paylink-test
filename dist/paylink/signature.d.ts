export declare const PAYLINK_WEBHOOK_SECRET = "paylink_test_secret";
export declare function signRawBody(raw: Buffer): string;
export declare function hasValidSignature(raw: Buffer | undefined, header: string | undefined): boolean;
