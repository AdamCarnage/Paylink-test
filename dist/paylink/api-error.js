"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.apiError = apiError;
const common_1 = require("@nestjs/common");
function apiError(status, error) {
    return new common_1.HttpException({ error }, status);
}
//# sourceMappingURL=api-error.js.map