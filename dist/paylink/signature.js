"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PAYLINK_WEBHOOK_SECRET = void 0;
exports.signRawBody = signRawBody;
exports.hasValidSignature = hasValidSignature;
const crypto_1 = require("crypto");
exports.PAYLINK_WEBHOOK_SECRET = 'paylink_test_secret';
function signRawBody(raw) {
    return (0, crypto_1.createHmac)('sha256', exports.PAYLINK_WEBHOOK_SECRET).update(raw).digest('hex');
}
function hasValidSignature(raw, header) {
    if (!raw || header === undefined) {
        return false;
    }
    const given = header.trim().toLowerCase();
    if (!/^[0-9a-f]{64}$/.test(given)) {
        return false;
    }
    const expected = signRawBody(raw);
    return (0, crypto_1.timingSafeEqual)(Buffer.from(expected, 'hex'), Buffer.from(given, 'hex'));
}
//# sourceMappingURL=signature.js.map