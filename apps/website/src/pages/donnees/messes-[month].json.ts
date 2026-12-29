/** Messes d'un mois, lues par le navigateur quand il en a besoin. */
import type { APIRoute, GetStaticPaths } from 'astro';
import { readSiteOnce } from '../../build/read-site.ts';

export const getStaticPaths = (() =>
  [...readSiteOnce(import.meta.env.BASE_URL).masses.keys()].map((month) => ({
    params: { month },
  }))) satisfies GetStaticPaths;

export const GET: APIRoute = ({ params }) =>
  Response.json(readSiteOnce(import.meta.env.BASE_URL).masses.get(params['month'] ?? '') ?? []);
