declare module 'passport-custom' {
  import { Strategy as BaseStrategy } from 'passport';

  export class Strategy extends BaseStrategy {
    constructor(verify: (req: unknown, done: (error: unknown, user?: unknown, info?: unknown) => void) => void);
  }
}
