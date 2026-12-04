import { pathsToModuleNameMapper } from 'ts-jest';
import { compilerOptions } from './tsconfig.json';

export default {
  moduleFileExtensions: ['js', 'json', 'ts'],
  rootDir: '.',
  testRegex: '.*\\.spec\\.ts$',
  transform: {
    '^.+\\.(t|j)s$': 'ts-jest',
  },
  moduleNameMapper: {
    ...pathsToModuleNameMapper(compilerOptions.paths || {}, { prefix: '<rootDir>/' }),
    '^@nestjs/jwt$': '<rootDir>/src/auth/guards/__mocks__/nestjs-jwt.mock.js',
    '^@nestjs/config$': '<rootDir>/src/auth/guards/__mocks__/nestjs-config.mock.js',
    '^@nestjs/passport$': '<rootDir>/src/__mocks__/nestjs-passport.mock.ts',
  },
  collectCoverageFrom: ['<rootDir>/src/**/*.ts'],
  coverageDirectory: '<rootDir>/coverage',
  testEnvironment: 'node',
};
