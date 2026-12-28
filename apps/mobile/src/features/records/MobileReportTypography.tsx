import {createContext,useContext,type PropsWithChildren} from 'react';
import {useFonts} from 'expo-font';
import {Text,type TextProps} from 'react-native';
import {useMobileUiLocale} from '@/ui/mobile-ui-locale';
import {MobileBrandTitle} from '@/ui/MobileBrandType';
const ReportFontContext=createContext(false);
export function MobileReportFontProvider({children}:PropsWithChildren){const [loaded]=useFonts({MyeongHaReportBody:require('../../../assets/brand/NotoSerifKR-Report-600.ttf'),MyeongHaReportHeading:require('../../../assets/brand/NotoSerifKR-Report-700.ttf')});return <ReportFontContext.Provider value={loaded}>{children}</ReportFontContext.Provider>}
export function MobileReportText({body=false,style,...props}:TextProps&{body?:boolean}){const loaded=useContext(ReportFontContext);const {locale}=useMobileUiLocale();return loaded&&(locale==='ko-KR'||locale==='en-US')?<Text {...props} style={[style,{fontFamily:body?'MyeongHaReportBody':'MyeongHaReportHeading',fontWeight:'normal'}]}/>:<MobileBrandTitle {...props} style={style}/>}