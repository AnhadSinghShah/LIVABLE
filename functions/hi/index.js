// GET /hi/: the home page in Hindi
import { home } from '../_home.js';

export const onRequestGet = (c) => home(c, true);
