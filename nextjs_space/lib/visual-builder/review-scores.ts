/** The nine things the page check scores. Same list as guide 13 in the design skill. Shared by the browser and the server. */
export const SCORES=['clear','idea','variety','letters','color','pictures','words','booking','device_fit'] as const;
export type Look={scores:Record<(typeof SCORES)[number],number>;first_impression:string;weakest:{section:number;problem:string;fix:string}[]};
/** Longest side, in pixels, of the one picture that shows the whole page. */
export const MAX_SHEET=1536;
