import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const projects = defineCollection({
  loader: glob({ pattern: '*.yaml', base: './src/content/projects' }),
  schema: ({ image }) => {
    const visual = z.object({
      image: image(),
      alt: z.string().min(1),
      caption: z.string().min(1),
    });
    const link = z.object({
      label: z.string(),
      href: z.url({ protocol: /^https$/ }),
    });

    return z.object({
      title: z.string(),
      draft: z.boolean().default(true),
      order: z.number().int().default(100),
      platform: z.string(),
      brand: z.string(),
      release: z.string(),
      role: z.string(),
      summary: z.string(),
      cover: visual,
      featuredImage: visual.optional(),
      card: visual,
      socialImage: z.string().startsWith('/').optional(),
      links: z.array(link).default([]),
      sections: z.array(z.object({
        title: z.string(),
        intro: z.string(),
        details: z.array(z.object({ title: z.string(), description: z.string() })).default([]),
        images: z.array(visual).max(3).default([]),
      })),
      inclusions: z.string(),
      mediaNote: z.string().optional(),
    });
  },
});

export const collections = { projects };
