import { isLang, type Lang } from './i18n/types';

/**
 * The page's URL flags (?debug=, ?coins=, ?time=, ?reset= ...). They only exist on the dev server:
 * in a production build every parameter is ignored, so there is no sandbox and no flag.
 */
export function pageParams(): URLSearchParams {
  return import.meta.env.DEV ? new URLSearchParams(location.search) : new URLSearchParams();
}

/**
 * Dev flag `?lang=pl|en` (slice 44): the language for this session, over the saved choice, never saved. Unlike every other flag it does
 * NOT turn on the sandbox (`isSandbox` skips it, like `?skipnames`), so a Polish screenshot still has the real save.
 */
export function langFlag(): Lang | null {
  const v = pageParams().get('lang');
  return isLang(v) ? v : null;
}
