import { createContext, useContext, type PropsWithChildren } from 'react';
import { useFonts } from 'expo-font';
import { Text, type TextProps } from 'react-native';
import { useMobileUiLocale } from './mobile-ui-locale';
const BrandFontContext = createContext(false);
export function MobileBrandTypeProvider({ children }: PropsWithChildren) {
  const [loaded] = useFonts({ MyeongHaMaru: require('../../assets/brand/MaruBuri-SemiBold.ttf'), MyeongHaHanja: require('../../assets/brand/NotoSerifKR-Saju-Subset.ttf') });
  return <BrandFontContext.Provider value={loaded}>{children}</BrandFontContext.Provider>;
}
export function MobileBrandTitle({style,...props}:TextProps){
  const ready=useContext(BrandFontContext);
  const {locale}=useMobileUiLocale();
  // The bundled web typeface includes Korean and Latin; native CJK fonts cover Japanese/Chinese.
  return <Text {...props} style={[style,ready&&(locale==='ko-KR'||locale==='en-US')?{fontFamily:'MyeongHaMaru',fontWeight:'normal'}:null]}/>;
}

export function MobileSajuGlyph({style,...props}:TextProps){
  const ready=useContext(BrandFontContext);
  return <Text {...props} style={[style,ready?{fontFamily:'MyeongHaHanja',fontWeight:'normal'}:null]}/>;
}
