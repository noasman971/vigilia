/** Images, polices et missel, servis tels quels. */
import { readFileSync } from 'node:fs';
import type { APIRoute, GetStaticPaths } from 'astro';
import { findServedFiles } from '../../build/content-files.ts';

export const getStaticPaths = (() =>
  [...findServedFiles()].map(([file, path]) => ({
    params: { file },
    props: { path },
  }))) satisfies GetStaticPaths;

export const GET: APIRoute = ({ props }) => new Response(readFileSync(String(props['path'])));
