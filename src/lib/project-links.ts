import { z } from 'astro/zod';

function httpsProjectLink(hostname?: string) {
  return z
    .string()
    .refine(
      (value) =>
        ['\t', '\n', '\r'].every((character) => !value.includes(character)),
      { message: 'Use a URL without tabs or line breaks.' },
    )
    .refine(
      (value) => {
        const url = URL.parse(value);
        return (
          url?.protocol === 'https:' &&
          (hostname === undefined || url.hostname === hostname)
        );
      },
      {
        message: hostname
          ? `Use an absolute HTTPS URL on ${hostname}.`
          : 'Use an absolute HTTPS URL.',
      },
    )
    .optional();
}

export const projectLinksSchema = z
  .object({
    github: httpsProjectLink('github.com'),
    npm: httpsProjectLink('www.npmjs.com'),
    live: httpsProjectLink(),
    caseStudy: httpsProjectLink(),
  })
  .refine(
    (entryLinks) =>
      Boolean(
        entryLinks.github ||
        entryLinks.npm ||
        entryLinks.live ||
        entryLinks.caseStudy,
      ),
    {
      message:
        'Provide at least one link in links.github, links.npm, links.live, or links.caseStudy.',
    },
  );
