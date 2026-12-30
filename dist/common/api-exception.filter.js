"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.ApiExceptionFilter = void 0;
const common_1 = require("@nestjs/common");
let ApiExceptionFilter = class ApiExceptionFilter {
    catch(exception, host) {
        const response = host.switchToHttp().getResponse();
        if (exception instanceof common_1.HttpException) {
            const status = exception.getStatus();
            const body = exception.getResponse();
            response.status(status).json({ error: errorText(body, status) });
            return;
        }
        response.status(common_1.HttpStatus.INTERNAL_SERVER_ERROR).json({
            error: 'internal error',
        });
    }
};
exports.ApiExceptionFilter = ApiExceptionFilter;
exports.ApiExceptionFilter = ApiExceptionFilter = __decorate([
    (0, common_1.Catch)()
], ApiExceptionFilter);
function errorText(body, status) {
    if (typeof body === 'string') {
        return body;
    }
    if ('error' in body && typeof body.error === 'string' && !('statusCode' in body)) {
        return body.error;
    }
    if ('message' in body) {
        const message = body.message;
        if (typeof message === 'string') {
            return message;
        }
        if (Array.isArray(message) && message.every((item) => typeof item === 'string')) {
            return message.join(', ');
        }
    }
    return status === common_1.HttpStatus.BAD_REQUEST
        ? 'request body must be valid JSON'
        : 'internal error';
}
//# sourceMappingURL=api-exception.filter.js.map