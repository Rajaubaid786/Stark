import type { SiteSettings, ToolRecord } from '../shared/types.ts';

function setMetaTag(attr: 'name' | 'property', key: string, content: string): void {
  let el = document.querySelector(`meta[${attr}="${key}"]`) as HTMLMetaElement | null;
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function setCanonical(url: string): void {
  let link = document.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }
  link.setAttribute('href', url);
}

function setJsonLd(data: unknown): void {
  let script = document.getElementById('stark-jsonld') as HTMLScriptElement | null;
  if (!script) {
    script = document.createElement('script');
    script.id = 'stark-jsonld';
    script.type = 'application/ld+json';
    document.head.appendChild(script);
  }
  script.textContent = JSON.stringify(data);
}

export function applyPageSeo(settings: SiteSettings, tool?: ToolRecord | null, customTitle?: string): void {
  const canonical = `${window.location.origin}${window.location.pathname}`;
  const title = customTitle
    ? `${customTitle} | ${settings.brand_name}`
    : tool
      ? tool.seo_title || `${tool.name} Online Free | ${settings.brand_name}`
      : settings.global_seo_title;

  const description = tool
    ? tool.seo_description || tool.description
    : settings.global_seo_description;

  document.title = title;
  setMetaTag('name', 'description', description);
  setMetaTag('name', 'robots', customTitle === 'Admin Portal' ? 'noindex, nofollow' : 'index, follow');
  setMetaTag('property', 'og:site_name', settings.brand_name);
  setMetaTag('property', 'og:title', title);
  setMetaTag('property', 'og:description', description);
  setMetaTag('property', 'og:url', canonical);
  setMetaTag('name', 'twitter:title', title);
  setMetaTag('name', 'twitter:description', description);
  setCanonical(canonical);

  if (tool) {
    const graph: unknown[] = [
      {
        '@context': 'https://schema.org',
        '@type': 'WebApplication',
        name: `${tool.name} — ${settings.brand_name}`,
        url: canonical,
        applicationCategory: 'BusinessApplication',
        operatingSystem: 'All',
        description,
        offers: {
          '@type': 'Offer',
          price: '0',
          priceCurrency: 'USD',
        },
      },
    ];

    if (tool.howto_steps && tool.howto_steps.length > 0) {
      graph.push({
        '@context': 'https://schema.org',
        '@type': 'HowTo',
        name: `How to use ${tool.name} on ${settings.brand_name}`,
        step: tool.howto_steps.map((s, idx) => ({
          '@type': 'HowToStep',
          position: idx + 1,
          name: s.title,
          text: s.detail,
        })),
      });
    }

    if (tool.faqs && tool.faqs.length > 0) {
      graph.push({
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        mainEntity: tool.faqs.map((f) => ({
          '@type': 'Question',
          name: f.question,
          acceptedAnswer: {
            '@type': 'Answer',
            text: f.answer,
          },
        })),
      });
    }

    setJsonLd(graph);
  } else {
    setJsonLd({
      '@context': 'https://schema.org',
      '@type': 'WebApplication',
      name: settings.brand_name,
      url: canonical,
      applicationCategory: 'BusinessApplication',
      operatingSystem: 'All',
      description,
      offers: {
        '@type': 'Offer',
        price: '0',
        priceCurrency: 'USD',
      },
    });
  }
}
