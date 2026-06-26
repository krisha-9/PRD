import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PassportModule } from '@nestjs/passport';
import { JwtModule } from '@nestjs/jwt';
import { ConfigModule, ConfigService } from '@nestjs/config';

// Redis Module
import { RedisConnectionModule } from '../database-connections/redis/redis-connection.module';

// Entities
import { User } from './entities/user.entity';
import { Role } from './entities/role.entity';
import { Permission } from './entities/permission.entity';
import { UserRole } from './entities/user-role.entity';
import { RolePermission } from './entities/role-permission.entity';
import { RefreshToken } from './entities/refresh-token.entity';
import { UserSession } from './entities/user-session.entity';
import { PasswordReset } from './entities/password-reset.entity';
import { LoginHistory } from './entities/login-history.entity';
import { AuditEvent } from './entities/audit-event.entity';

// Repositories
import { UserRepository } from './repositories/user.repository';
import { RoleRepository } from './repositories/role.repository';
import { PermissionRepository } from './repositories/permission.repository';
import { UserRoleRepository } from './repositories/user-role.repository';
import { RolePermissionRepository } from './repositories/role-permission.repository';
import { SessionRepository } from './repositories/session.repository';
import { RefreshTokenRepository } from './repositories/refresh-token.repository';
import { AuditEventRepository } from './repositories/audit-event.repository';

// Services
import { UsersService } from './services/users.service';
import { RolesService } from './services/roles.service';
import { PermissionsService } from './services/permissions.service';
import { SessionsService } from './services/sessions.service';
import { TokenService } from './services/token.service';
import { AuthService } from './services/auth.service';
import { AuthorizationService } from './services/authorization.service';

// Strategies & Guards
import { AccessTokenStrategy } from './strategies/access-token.strategy';
import { RefreshTokenStrategy } from './strategies/refresh-token.strategy';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { RolesGuard } from './guards/roles.guard';
import { PermissionsGuard } from './guards/permissions.guard';

// Controllers
import { AuthController } from './controllers/auth.controller';
import { UsersController } from './controllers/users.controller';
import { RolesController } from './controllers/roles.controller';
import { PermissionsController } from './controllers/permissions.controller';
import { SessionsController } from './controllers/sessions.controller';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      User,
      Role,
      Permission,
      UserRole,
      RolePermission,
      RefreshToken,
      UserSession,
      PasswordReset,
      LoginHistory,
      AuditEvent,
    ]),
    PassportModule.register({ defaultStrategy: 'jwt' }),
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        secret: configService.get<string>('jwt.secret'),
        signOptions: {
          expiresIn: configService.get<string>('jwt.expiresIn'),
        },
      }),
    }),
    RedisConnectionModule,
  ],
  controllers: [
    AuthController,
    UsersController,
    RolesController,
    PermissionsController,
    SessionsController,
  ],
  providers: [
    // Repositories
    UserRepository,
    RoleRepository,
    PermissionRepository,
    UserRoleRepository,
    RolePermissionRepository,
    SessionRepository,
    RefreshTokenRepository,
    AuditEventRepository,
    // Services
    UsersService,
    RolesService,
    PermissionsService,
    SessionsService,
    TokenService,
    AuthService,
    AuthorizationService,
    // Strategies & Guards
    AccessTokenStrategy,
    RefreshTokenStrategy,
    JwtAuthGuard,
    RolesGuard,
    PermissionsGuard,
  ],
  exports: [
    TypeOrmModule,
    UserRepository,
    RoleRepository,
    PermissionRepository,
    UserRoleRepository,
    RolePermissionRepository,
    SessionRepository,
    RefreshTokenRepository,
    AuditEventRepository,
    UsersService,
    RolesService,
    PermissionsService,
    SessionsService,
    TokenService,
    AuthService,
    AuthorizationService,
    JwtAuthGuard,
    RolesGuard,
    PermissionsGuard,
  ],
})
export class AuthModule {}
