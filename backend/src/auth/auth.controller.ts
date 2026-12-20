import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import {
  Body,
  Controller,
  Get,
  HttpCode,
  Post,
  Patch,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from './jwt-auth.guard';
import { AuthService } from './auth.service';
import { GoogleLoginDto } from './google-login.dto';
import { LoginDto } from './login.dto';
import { SignupDto } from './signup.dto';
import { RefreshDto } from './refresh.dto';
import { SendCodeDto } from './send-code.dto';
import { VerifyCodeDto } from './verify-code.dto';
import { ResetPasswordDto } from './reset-password.dto';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Get('check-id')
  @ApiOperation({ summary: 'Check if ID is is available' })
  @ApiResponse({
    status: 200,
    description: 'true = available, false = already taken',
  })
  checkId(@Query('id') id: string) {
    return this.authService.checkId(id);
  }

  @Post('signup')
  @ApiOperation({ summary: 'Sign up with ID and password' })
  @ApiResponse({ status: 409, description: 'ID already exists' })
  signup(@Body() dto: SignupDto) {
    return this.authService.signup(dto);
  }

  @Post('login')
  @HttpCode(200)
  @ApiOperation({ summary: 'Log in with ID and password' })
  @ApiResponse({
    status: 200,
    description: 'Returns accessToken and refreshToken',
  })
  @ApiResponse({ status: 401, description: 'Wrong ID or password' })
  login(@Body() dto: LoginDto) {
    return this.authService.login(dto);
  }

  @Post('logout')
  @HttpCode(200)
  @UseGuards(JwtAuthGuard)
  logout(@Req() req: { userId: string }, @Body() dto: RefreshDto) {
    return this.authService.logout(req.userId, dto.refreshToken);
  }

  @Post('google')
  @HttpCode(200)
  @ApiOperation({ summary: 'Log in with Google idToken' })
  @ApiResponse({
    status: 200,
    description: 'Returns accessToken and refreshToken',
  })
  @ApiResponse({ status: 401, description: 'Invalid Google idToken' })
  @ApiResponse({
    status: 409,
    description: 'Email already registered with ID signup',
  })
  googleLogin(@Body() dto: GoogleLoginDto) {
    return this.authService.googleLogin(dto);
  }

  @Post('refresh')
  @HttpCode(200)
  refresh(@Body() dto: RefreshDto) {
    return this.authService.refresh(dto.refreshToken);
  }

  @Post('email/send')
  @HttpCode(200)
  sendCode(@Body() dto: SendCodeDto) {
    return this.authService.sendResetCode(dto.email);
  }

  @Post('email/verify')
  @HttpCode(200)
  verifyCode(@Body() dto: VerifyCodeDto) {
    return this.authService.verifyResetCode(dto.email, dto.code);
  }

  @Patch('password')
  @HttpCode(200)
  resetPassword(@Body() dto: ResetPasswordDto) {
    return this.authService.resetPassword(dto.email, dto.code, dto.newPassword);
  }
}
