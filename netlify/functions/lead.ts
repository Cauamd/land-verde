/**
 * Função da Netlify: POST /api/lead (formulário "Quero testar grátis").
 * Lógica em server/handler.ts (independe da hospedagem). Leads ficam no Netlify Blobs, store "leads"
 * (ou no Upstash Redis, se as envs KV_REST_API_* existirem). Envs: ver .env.example e README.
 */
import { getStore } from '@netlify/blobs'
import { handlerFromEnv, type Env } from '../../server/handler.js'
import { BlobsStore } from '../../server/store.js'

type NetlifyContext = { site?: { url?: string }; deploy?: { context?: string } }

export default async (req: Request, context: NetlifyContext) => {
  const env: Env = { ...(process.env as Env), URL: context.site?.url ?? process.env.URL, CONTEXT: context.deploy?.context ?? process.env.CONTEXT }
  const handle = handlerFromEnv(env, () => new BlobsStore(getStore({ name: 'leads', consistency: 'strong' })))
  return handle(req)
}

export const config = { path: '/api/lead' }
