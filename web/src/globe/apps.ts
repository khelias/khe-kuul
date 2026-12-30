// The browsers inside other apps, told by the name that they give themselves.
import { shakenByApp } from './motion.ts';

/** Whether a download is lost without a word: so in every Android app's own browser, and in these also elsewhere. */
export const savesNothing = (agent: string): boolean => shakenByApp(agent) || /; wv\)|\b(Barcelona|BytedanceWebview|musical_ly|MicroMessenger|Telegram)|\bLine\//.test(agent);
