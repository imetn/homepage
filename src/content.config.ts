import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

const blog = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './src/content/blog' }),
  schema: z.object({
    title: z.string(),
    date: z.string(),
    description: z.string(),
    lang: z.enum(['en', 'zh']),
    tags: z.array(z.string()).optional().default([]),
    cover: z.string().optional(),
    authorship: z.enum(['human', 'ai-assisted', 'ai-polished']).optional(),
    authorshipNote: z.string().optional(),
  }),
});

export const collections = { blog };
