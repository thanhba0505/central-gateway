import { Test, TestingModule } from '@nestjs/testing';
import { JwtService } from '@nestjs/jwt';
import { AuthService } from './auth.service';
import { PrismaService } from '../prisma/prisma.service';

describe('AuthService', () => {
  let service: AuthService;
  let prismaMock: {
    user: { findFirst: jest.Mock; findUnique: jest.Mock; create: jest.Mock; update: jest.Mock };
    userSession: { create: jest.Mock; findUnique: jest.Mock; deleteMany: jest.Mock };
  };
  let jwtMock: { sign: jest.Mock; decode: jest.Mock };

  beforeEach(async () => {
    prismaMock = {
      user: {
        findFirst: jest.fn(),
        findUnique: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
      userSession: {
        create: jest.fn(),
        findUnique: jest.fn(),
        deleteMany: jest.fn(),
      },
    };

    jwtMock = {
      sign: jest.fn().mockReturnValue('mock.jwt.token'),
      decode: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: PrismaService, useValue: prismaMock },
        { provide: JwtService, useValue: jwtMock },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('googleLogin', () => {
    it('should link and return existing user if email matches', async () => {
      const mockUser = {
        id: 'user-google-1',
        username: 'existing_user',
        email: 'test@example.com',
        role: 'USER',
        googleId: null,
        avatarUrl: null,
        isEmailVerified: true,
        isActive: true,
        createdAt: new Date(),
      };

      prismaMock.user.findFirst.mockResolvedValue(mockUser);
      prismaMock.user.update.mockResolvedValue({
        ...mockUser,
        googleId: 'google_12345',
      });

      const result = await service.googleLogin({
        email: 'test@example.com',
        googleId: 'google_12345',
        name: 'Existing User',
      });

      expect(result.username).toBe('existing_user');
      expect(prismaMock.user.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'user-google-1' },
          data: expect.objectContaining({ googleId: 'google_12345' }),
        }),
      );
    });

    it('should provision new user when email does not exist', async () => {
      prismaMock.user.findFirst.mockResolvedValue(null);
      prismaMock.user.findUnique.mockResolvedValue(null);
      prismaMock.user.create.mockResolvedValue({
        id: 'new-user-1',
        username: 'new_google_user',
        email: 'newuser@example.com',
        role: 'USER',
        googleId: 'google_new_123',
        avatarUrl: null,
        isEmailVerified: true,
        isActive: true,
        createdAt: new Date(),
      });

      const result = await service.googleLogin({
        email: 'newuser@example.com',
        name: 'New Google User',
        googleId: 'google_new_123',
      });

      expect(result.id).toBe('new-user-1');
      expect(prismaMock.user.create).toHaveBeenCalled();
    });

    it('should verify google credential token via OAuth2Client', async () => {
      process.env.GOOGLE_CLIENT_ID = 'mock-google-client-id.apps.googleusercontent.com';
      const mockPayload = {
        sub: 'google_sub_999',
        email: 'verified@example.com',
        name: 'Verified User',
        picture: 'https://lh3.googleusercontent.com/avatar.jpg',
      };

      const mockVerifyIdToken = jest.fn().mockResolvedValue({
        getPayload: () => mockPayload,
      });

      // Inject mocked client
      (service as unknown as { googleClient: unknown }).googleClient = {
        verifyIdToken: mockVerifyIdToken,
      };

      prismaMock.user.findFirst.mockResolvedValue(null);
      prismaMock.user.findUnique.mockResolvedValue(null);
      prismaMock.user.create.mockResolvedValue({
        id: 'new-verified-user',
        username: 'verified_user',
        email: 'verified@example.com',
        role: 'USER',
        googleId: 'google_sub_999',
        avatarUrl: 'https://lh3.googleusercontent.com/avatar.jpg',
        isEmailVerified: true,
        isActive: true,
        createdAt: new Date(),
      });

      const result = await service.googleLogin({
        credential: 'valid-google-id-token',
      });

      expect(mockVerifyIdToken).toHaveBeenCalledWith({
        idToken: 'valid-google-id-token',
        audience: 'mock-google-client-id.apps.googleusercontent.com',
      });
      expect(result.email).toBe('verified@example.com');
    });
  });

  describe('updateProfile', () => {
    it('should update user username and email successfully', async () => {
      const existingUser = {
        id: 'user-1',
        username: 'old_user',
        email: 'old@example.com',
        role: 'USER',
        avatarUrl: null,
        isEmailVerified: true,
        isActive: true,
        createdAt: new Date(),
      };

      prismaMock.user.findUnique.mockImplementation(
        ({ where }: { where: { id?: string; username?: string; email?: string } }) => {
          if (where.id) return Promise.resolve(existingUser);
          return Promise.resolve(null);
        },
      );

      prismaMock.user.update.mockResolvedValue({
        ...existingUser,
        username: 'new_user',
        email: 'new@example.com',
      });

      const result = await service.updateProfile('user-1', {
        username: 'new_user',
        email: 'new@example.com',
      });

      expect(result.username).toBe('new_user');
      expect(result.email).toBe('new@example.com');
    });
  });

  describe('validateUser', () => {
    const originalEnv = process.env.NODE_ENV;

    afterEach(() => {
      process.env.NODE_ENV = originalEnv;
    });

    it('allows devBypass login in non-production for active users without password verification', async () => {
      process.env.NODE_ENV = 'development';
      prismaMock.user.findFirst.mockResolvedValue({
        id: 'dev-admin-1',
        username: 'admin',
        email: 'admin@wonderlab.local',
        role: 'ADMIN',
        passwordHash: null,
        googleId: null,
        avatarUrl: null,
        isEmailVerified: true,
        isActive: true,
        createdAt: new Date(),
      });

      const result = await service.validateUser({
        username: 'admin',
        password: '',
        devBypass: true,
      });

      expect(result.id).toBe('dev-admin-1');
      expect(result.role).toBe('ADMIN');
    });

    it('rejects devBypass login in production when password is missing', async () => {
      process.env.NODE_ENV = 'production';
      prismaMock.user.findFirst.mockResolvedValue({
        id: 'dev-admin-1',
        username: 'admin',
        email: 'admin@wonderlab.local',
        role: 'ADMIN',
        passwordHash: null,
        googleId: null,
        avatarUrl: null,
        isEmailVerified: true,
        isActive: true,
        createdAt: new Date(),
      });

      await expect(
        service.validateUser({
          username: 'admin',
          password: '',
          devBypass: true,
        }),
      ).rejects.toThrow('Invalid username or password');
    });
  });
});
