// GET /: the home page with today's cases and counts (functions/_home.js)
import { home } from './_home.js';

export const onRequestGet = (c) => home(c, false);
