export const GENRES = ['Drama','Romance','Comédia','Suspense','Terror','Ação','Aventura','Fantasia','Ficção científica','Documentário','Animação','Anime','Musical','Histórico','Crime','Coming of age','Família'] as const;
export function validateGenreSuggestion(value: unknown): { genres: string[]; principal: string } {
  const v = value as { genres?: unknown; principal?: unknown };
  if (!v || !Array.isArray(v.genres) || v.genres.length < 1 || v.genres.length > 4 || new Set(v.genres).size !== v.genres.length || v.genres.some(g => typeof g !== 'string' || !GENRES.includes(g as typeof GENRES[number])) || typeof v.principal !== 'string' || !v.genres.includes(v.principal)) throw new Error('Sugestão inválida: revise manualmente.');
  return { genres: v.genres as string[], principal: v.principal };
}
export function plainText(value: string = '') { return value.replace(/<[^>]*>/g, '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&nbsp;/g, ' ').trim(); }
export function translatedGenres(labels: string[]): string[] {
  const aliases: Record<string,string> = { comedy:'Comédia',romance:'Romance',drama:'Drama',thriller:'Suspense',horror:'Terror',action:'Ação',adventure:'Aventura',fantasy:'Fantasia','science-fiction':'Ficção científica','science fiction':'Ficção científica',documentary:'Documentário',animation:'Animação',anime:'Anime',music:'Musical',musical:'Musical',history:'Histórico',historical:'Histórico',crime:'Crime','coming of age':'Coming of age',family:'Família' };
  return [...new Set(labels.map(raw => { const label = raw.replace(/ (film|television series|filme|série)$/i,''); return GENRES.find(g => g.toLowerCase() === label.toLowerCase()) || aliases[label.toLowerCase()]; }).filter(Boolean))] as string[];
}
