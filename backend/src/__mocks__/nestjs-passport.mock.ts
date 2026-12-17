export const AuthGuard = (_strategy: string) => {
  void _strategy;
  return class MockAuthGuard {
    canActivate(): boolean {
      return true;
    }

    handleRequest<TUser = unknown>(_err: unknown, user: TUser): TUser {
      return user;
    }
  };
};

export const PassportModule = {
  register: () => ({ module: class {} }),
  forRoot: () => ({ module: class {} }),
};

export const PassportStrategy = (_strategy: unknown, _name?: string) => {
  return class MockPassportStrategy {
    constructor(..._args: unknown[]) {}
  };
};
