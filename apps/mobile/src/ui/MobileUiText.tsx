import { Text, type TextProps } from 'react-native';

import { localizeMobileLiteralText } from './mobile-ui-copy.js';
import {syncedMobileCopy} from './mobile-synced-copy';
import { useMobileUiLocale } from './mobile-ui-locale.js';

/**
 * Opt-in ONLY for leaf UI literals. Never replace Text around user messages,
 * account data, dynamic server facts, or official interpretations.
 */
export function MobileUiText({ children, ...props }: TextProps) {
  const { locale } = useMobileUiLocale();
  return (
    <Text {...props}>
      {typeof children === 'string' ? (syncedMobileCopy(children.trim(), locale) === children.trim() ? localizeMobileLiteralText(children, locale) : children.replace(children.trim(), syncedMobileCopy(children.trim(), locale))) : children}
    </Text>
  );
}
