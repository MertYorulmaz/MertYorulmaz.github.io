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
    const folderCard = z.object({
      image: image(),
      alt: z.string().min(1),
    });
    const link = z.object({
      label: z.string(),
      href: z.url({ protocol: /^https$/ }),
    });
    const clip = z.object({
      id: z.string(),
      title: z.string(),
      tag: z.string(),
      gpuCost: z.string(),
      summary: z.string(),
      note: z.string().optional(),
      video: z.string().startsWith('/'),
      poster: image(),
      alt: z.string().min(1),
    });
    const optimization = z.object({
      title: z.string(),
      summary: z.string(),
      beforeLabel: z.string(),
      beforeMs: z.number(),
      afterLabel: z.string(),
      afterMs: z.number(),
      note: z.string(),
    });
    const layerBreakdown = z.object({
      title: z.string(),
      intro: z.string(),
      steps: z.array(z.object({
        label: z.string(),
        caption: z.string(),
        image: image(),
        alt: z.string().min(1),
      })).min(2),
    });

    return z.object({
      title: z.string(),
      draft: z.boolean().default(true),
      order: z.number().int().default(100),
      folderTag: z.string(),
      folderLabel: z.string(),
      folderMeta: z.string(),
      folderAccent: z.enum(['crimson', 'azure', 'amber']).default('azure'),
      folderCards: z.array(folderCard).min(3).max(4),
      platform: z.string(),
      brand: z.string(),
      release: z.string(),
      role: z.string(),
      summary: z.string(),
      heroVideo: z.string().startsWith('/').optional(),
      cover: visual,
      featuredImage: visual.optional(),
      card: visual,
      socialImage: z.string().startsWith('/').optional(),
      links: z.array(link).default([]),
      clips: z.array(clip).default([]),
      optimization: optimization.optional(),
      layerBreakdown: layerBreakdown.optional(),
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
