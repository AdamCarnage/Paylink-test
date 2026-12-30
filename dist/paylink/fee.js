"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.paylinkFee = paylinkFee;
function paylinkFee(amount) {
    return Math.max(100, Math.floor(amount / 100));
}
//# sourceMappingURL=fee.js.map