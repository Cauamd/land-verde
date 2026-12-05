/**
 * Vercel Function: POST /api/lead (formulário "Quero testar grátis").
 * Lógica em api/_lib/handler.ts (arquivos com "_" não viram rotas). Envs: ver .env.example e README.
 */
import { handlerFromEnv } from './_lib/handler.js'

const handle = handlerFromEnv()

export default { fetch: (req: Request) => handle(req) }
