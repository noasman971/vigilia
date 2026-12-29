/** Contenu commun, lu par le navigateur. */
import type { APIRoute } from 'astro';
import { readSiteOnce } from '../../build/read-site.ts';

export const GET: APIRoute = () => Response.json(readSiteOnce(import.meta.env.BASE_URL).content);
