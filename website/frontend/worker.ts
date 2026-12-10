import {
  handleDailyLiturgicalRequest,
  type DailyLiturgicalEdgeEnv,
} from './functions/api/public/daily-liturgical.js';
import {
  onRequest as proxyApiRequest,
  type PagesProxyEnv,
} from './functions/api/[[path]].js';

export interface FrontendWorkerEnv
  extends PagesProxyEnv,
    DailyLiturgicalEdgeEnv {
  ASSETS?: {
    fetch: (request: Request) => Promise<Response>;
  };
}

export interface ExecutionContextLike {
  waitUntil: (promise: Promise<unknown>) => void;
}

export default {
  async fetch(
    request: Request,
    env: FrontendWorkerEnv,
    ctx?: ExecutionContextLike,
  ): Promise<Response> {
    const url = new URL(request.url);
    const context = {
      request,
      env,
      params: {},
      waitUntil: ctx ? (p: Promise<unknown>) => ctx.waitUntil(p) : undefined,
    };

    if (url.pathname === '/api/public/daily-liturgical') {
      return handleDailyLiturgicalRequest(context);
    }

    if (url.pathname.startsWith('/api/')) {
      return proxyApiRequest(context);
    }

    if (env.ASSETS) {
      return env.ASSETS.fetch(request);
    }

    return new Response('Static assets binding unavailable', { status: 500 });
  },
};
