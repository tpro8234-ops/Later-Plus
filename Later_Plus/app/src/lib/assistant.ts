import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { authMiddleware } from '@/lib/auth/middleware';
export const askAssistant = createServerFn({method:'POST'})
  .middleware([authMiddleware])
  .validator(z.object({messages:z.array(z.object({role:z.enum(['user','assistant']),content:z.string().min(1).max(8000)})).min(1).max(20)}))
  .handler(async ({data,context}) => {
    const { requestAssistant } = await import('./assistant.server');
    return requestAssistant(data.messages, context.userId);
  });
