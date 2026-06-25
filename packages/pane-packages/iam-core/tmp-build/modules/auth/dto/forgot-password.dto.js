"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.ForgotPasswordResetDto = exports.ForgotPasswordSendCodeDto = void 0;
const class_validator_1 = require("class-validator");
const swagger_1 = require("@nestjs/swagger");
class ForgotPasswordSendCodeDto {
    phone;
}
exports.ForgotPasswordSendCodeDto = ForgotPasswordSendCodeDto;
__decorate([
    (0, swagger_1.ApiProperty)({ description: '注册时使用的手机号' }),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.IsNotEmpty)(),
    (0, class_validator_1.Matches)(/^1[3-9]\d{9}$/, { message: '请输入有效的手机号码' }),
    __metadata("design:type", String)
], ForgotPasswordSendCodeDto.prototype, "phone", void 0);
class ForgotPasswordResetDto {
    phone;
    code;
    newPassword;
}
exports.ForgotPasswordResetDto = ForgotPasswordResetDto;
__decorate([
    (0, swagger_1.ApiProperty)({ description: '手机号' }),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.IsNotEmpty)(),
    (0, class_validator_1.Matches)(/^1[3-9]\d{9}$/, { message: '请输入有效的手机号码' }),
    __metadata("design:type", String)
], ForgotPasswordResetDto.prototype, "phone", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ description: '短信验证码' }),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.IsNotEmpty)(),
    __metadata("design:type", String)
], ForgotPasswordResetDto.prototype, "code", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ description: '新密码（最少6字符）' }),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MinLength)(6, { message: '密码长度不少于6位' }),
    __metadata("design:type", String)
], ForgotPasswordResetDto.prototype, "newPassword", void 0);
//# sourceMappingURL=forgot-password.dto.js.map